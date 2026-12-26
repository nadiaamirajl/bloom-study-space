const progress = document.getElementById("sample-progress");
const label = document.getElementById("progress-label");
const completeButton = document.getElementById("complete-button");
const resetButton = document.getElementById("reset-button");

let completedSessions = 0;

function updateProgress() {
    progress.value = completedSessions;

    label.textContent =
        `${completedSessions} of 5 sessions`;
}

completeButton.addEventListener("click", function () {
    if (completedSessions < 5) {
        completedSessions++;
        updateProgress();
    }
});

resetButton.addEventListener("click", function () {
    completedSessions = 0;
    updateProgress();
});