document.querySelectorAll('.nav-item').forEach(function(i){i.addEventListener('click',function(){switchPage(this.dataset.page);});});
document.getElementById('modalOverlay').addEventListener('click',function(e){if(e.target===this)closeModal();});
setTimeout(hideSplash,8000);
init();
