// Switches between screens when a tab is tapped.
// Each tab button has data-target="name" and each screen has data-screen="name".

const tabs = document.querySelectorAll(".tab");
const screens = document.querySelectorAll(".screen");

function showScreen(name) {
  screens.forEach((screen) => {
    screen.hidden = screen.dataset.screen !== name;
  });

  tabs.forEach((tab) => {
    if (tab.dataset.target === name) {
      tab.setAttribute("aria-current", "page");
    } else {
      tab.removeAttribute("aria-current");
    }
  });

  document.getElementById("screens").scrollTop = 0;
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => showScreen(tab.dataset.target));
});
