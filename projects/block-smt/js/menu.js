let currentMenu = 1;

const singlePlayerBtn = document.getElementById('singleplayer-btn');
singlePlayerBtn.addEventListener("click", () => {
    changeMenu(2)
});

const multiPlayerBtn = document.getElementById('multiplayer-btn');
multiPlayerBtn.addEventListener("click", () => {
    changeMenu(3);
});

function changeMenu(num) {
    const current = document.getElementById(`menu-section-${currentMenu}`);
    current.classList.remove('active');
    currentMenu = num;
    const next = document.getElementById(`menu-section-${currentMenu}`);
    next.classList.add('active');
}