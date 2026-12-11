const { createHash } = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { Readable, Transform } = require('stream');
const { pipeline } = require('stream/promises');

const githubRepo = 'zk26/iKeeTeacherTool';
const giteeRepo = 'ikee002/iKeeTeacherTool';
const website = 'https://ikee002.top/updates/iKeeTeacherTool/';
const sources = [
  {
    name: 'GitHub',
    metadata: 'https://api.github.com/repos/' + githubRepo + '/releases?per_page=10',
    assets: 'https://github.com/' + githubRepo + '/releases/download/',
    redirects: ['release-assets.githubusercontent.com', 'objects.githubusercontent.com', 'github-releases.githubusercontent.com']
  },
  { name: '官网', metadata: website + 'latest.json', assets: website, redirects: [] },
  {
    name: 'Gitee',
    metadata: 'https://gitee.com/api/v5/repos/' + giteeRepo + '/releases',
    assets: 'https://gitee.com/' + giteeRepo + '/releases/download/',
    redirects: ['gitee.com', 'gitee-releases.oss-cn-beijing.aliyuncs.com']
  }
];

function versionParts(value) {
  const match = /^v?(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/.exec(value);
  return match ? match.slice(1).map(Number) : null;
}

function compareVersions(left, right) {
  const a = versionParts(left);
  const b = versionParts(right);
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

function isInstaller(name, version) {
  // 归一化匹配：忽略空格/点/下划线等分隔符、Setup/安装程序 等字样差异（gh 上传可能改写文件名）
  const norm = String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
  const digits = version.replace(/\./g, '');
  return norm.indexOf('ikeeteachertool') === 0 && norm.indexOf(digits) >= 0 && norm.lastIndexOf('exe') === norm.length - 3;
}

function digest(value) {
  const match = /^(?:sha256:)?([a-f0-9]{64})(?:\s|$)/i.exec(String(value || '').trim());
  return match ? match[1].toLowerCase() : '';
}

function releaseInfo(source, release) {
  const tag = String(release.tag_name || release.version || '');
  const parts = versionParts(tag);
  if (!parts || release.draft || release.prerelease) return null;
  const version = parts.join('.');
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const asset = assets.find(item => item && isInstaller(item.name, version));
  if (!asset) return null;

  const base = source === sources[1] ? source.assets : source.assets + encodeURIComponent(tag) + '/';
  const publishedUrl = typeof asset.browser_download_url === 'string' ? new URL(asset.browser_download_url) : null;
  const githubAsset = source === sources[0] && publishedUrl && publishedUrl.origin === 'https://github.com' &&
    publishedUrl.pathname.startsWith('/' + githubRepo + '/releases/download/');
  const giteeAttachment = source === sources[2] && publishedUrl && publishedUrl.origin === 'https://gitee.com' &&
    publishedUrl.pathname.startsWith('/' + giteeRepo + '/attach_files/');
  const assetUrl = githubAsset || giteeAttachment ? publishedUrl.href : base + encodeURIComponent(asset.name);
  const sidecar = assets.find(item => item && item.name === asset.name + '.sha256');
  const sidecarUrl = sidecar && typeof sidecar.browser_download_url === 'string'
    ? new URL(sidecar.browser_download_url) : null;
  const checksumUrl = sidecarUrl && sidecarUrl.protocol === 'https:' &&
    (source === sources[2]
      ? sidecarUrl.origin === 'https://gitee.com' && sidecarUrl.pathname.startsWith('/' + giteeRepo + '/attach_files/')
      : source === sources[0]
        ? sidecarUrl.origin === 'https://github.com' && sidecarUrl.pathname.startsWith('/' + githubRepo + '/releases/download/')
        : sidecarUrl.origin === new URL(source.assets).origin && sidecarUrl.pathname.startsWith(new URL(source.assets).pathname))
    ? sidecarUrl.href : base + encodeURIComponent(asset.name + '.sha256');
  const sha256 = digest(asset.digest || asset.sha256);
  if (!sha256 && !sidecar) throw new Error('缺少安装包 SHA-256');
  return {
    source,
    version,
    notes: String(release.body || release.notes || '').slice(0, 3000),
    assetUrl,
    checksumUrl,
    sha256
  };
}

function createUpdater(fetch, currentVersion, updateStatus) {
  let candidate;
  let checking;
  let work;

  async function request(url, source, signal) {
    for (let redirect = 0; redirect < 5; redirect++) {
      const response = await fetch(url, {
        redirect: 'manual',
        signal,
        headers: { 'User-Agent': 'iKeeTeacherTool/' + currentVersion }
      });
      if (![301, 302, 303, 307, 308].includes(response.status)) {
        if (!response.ok) {
          if (response.body) await response.body.cancel();
          throw new Error('HTTP ' + response.status);
        }
        return response;
      }
      const location = response.headers.get('location');
      if (response.body) await response.body.cancel();
      if (!location || !source) throw new Error('更新地址重定向无效');
      const next = new URL(location, url);
      if (next.protocol !== 'https:' || next.port || next.username || next.password ||
          !source.redirects.includes(next.hostname)) throw new Error('更新地址重定向无效');
      url = next.href;
    }
    throw new Error('更新地址重定向次数过多');
  }

  async function readText(url, source, limit) {
    const response = await request(url, source, AbortSignal.timeout(10000));
    const chunks = [];
    let size = 0;
    for await (const chunk of Readable.fromWeb(response.body)) {
      size += chunk.length;
      if (size > limit) throw new Error('更新信息超出大小限制');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString('utf8');
  }

  async function findRelease(source, wantedVersion) {
    const data = JSON.parse(await readText(source.metadata, null, 1024 * 1024));
    const releases = source === sources[1] && data && data.version ? [data] : data;
    if (!Array.isArray(releases)) throw new Error('更新源返回格式无效');
    let unusable = false;
    const updates = [];
    for (const release of releases) {
      if (!release || typeof release !== 'object' || release.draft || release.prerelease) continue;
      const tag = String(release.tag_name || release.version || '');
      if (!versionParts(tag) || compareVersions(tag, currentVersion) <= 0) continue;
      if (wantedVersion && compareVersions(tag, wantedVersion) !== 0) continue;
      try {
        const info = releaseInfo(source, release);
        if (info) updates.push(info);
        else unusable = true;
      } catch {
        unusable = true;
      }
    }
    updates.sort((a, b) => compareVersions(b.version, a.version));
    if (!updates.length && unusable) throw new Error('发行版缺少可校验的安装包');
    return updates[0];
  }

  async function checkSources() {
    candidate = undefined;
    let successful = 0;
    let failed = 0;
    for (const source of sources) {
      try {
        candidate = await findRelease(source);
        successful++;
        if (candidate) return { version: candidate.version, notes: candidate.notes, source: source.name };
      } catch {
        failed++;
      }
    }
    if (!successful || failed === sources.length) throw new Error('暂时无法连接更新源');
    return null;
  }

  async function downloadAsset(release, folder) {
    const expected = release.sha256 || digest(await readText(release.checksumUrl, release.source, 4096));
    if (!expected) throw new Error('安装包 SHA-256 无效');
    const response = await request(release.assetUrl, release.source, AbortSignal.timeout(20 * 60 * 1000));
    const limit = 512 * 1024 * 1024;
    const hash = createHash('sha256');
    const total = Number(response.headers.get('content-length'));
    let bytes = 0;
    let progress = -1;
    const meter = new Transform({
      transform(chunk, encoding, callback) {
        bytes += chunk.length;
        if (bytes > limit) return callback(new Error('安装包超出大小限制'));
        hash.update(chunk);
        const percent = total > 0 ? Math.min(99, Math.floor(bytes * 100 / total)) : null;
        if (percent !== progress && (percent === null || percent >= progress + 1)) {
          progress = percent;
          updateStatus(percent === null ? '正在从 ' + release.source.name + ' 下载更新…' :
            '正在从 ' + release.source.name + ' 下载更新 · ' + percent + '%');
        }
        callback(null, chunk);
      }
    });
    const partial = path.join(folder, 'installer.part');
    await pipeline(Readable.fromWeb(response.body), meter, fs.createWriteStream(partial, { flags: 'wx' }));
    if (hash.digest('hex') !== expected) throw new Error('安装包 SHA-256 校验失败');
    const file = path.join(folder, 'installer.exe');
    await fs.promises.rename(partial, file);
    return { file, folder };
  }

  async function downloadWithFallback(selected) {
    const folder = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ikee-update-'));
    let failure;
    try {
      for (const source of sources.slice(sources.indexOf(selected.source))) {
        try {
          const release = source === selected.source ? selected : await findRelease(source, selected.version);
          if (!release) continue;
          updateStatus('正在从 ' + source.name + ' 下载更新…');
          return await downloadAsset(release, folder);
        } catch (error) {
          failure = error;
          await fs.promises.rm(path.join(folder, 'installer.part'), { force: true });
        }
      }
      throw new Error('下载更新失败' + (failure ? '：' + failure.message : ''));
    } catch (error) {
      await fs.promises.rm(folder, { recursive: true, force: true });
      throw error;
    }
  }

  return {
    check() {
      if (!checking) checking = checkSources().finally(() => { checking = undefined; });
      return checking;
    },
    download() {
      if (!candidate) return Promise.reject(new Error('没有待安装的更新'));
      if (!work) work = downloadWithFallback(candidate).finally(() => { work = undefined; });
      return work;
    }
  };
}

module.exports = { createUpdater };
