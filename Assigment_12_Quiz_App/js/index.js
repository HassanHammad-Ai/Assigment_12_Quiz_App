import Quiz from "./quiz.js";
import Question from "./question.js";
import soundManager from "./sound.js";

/**
 * ============================================
 * MAIN ENTRY POINT (index.js)
 * ============================================
 */

// ============================================
// DOM Element References
// ============================================
const quizOptionsForm = document.getElementById("quizOptions");
const playerNameInput = document.getElementById("playerName");
const categoryMenuInput = document.getElementById("categoryMenu");
const difficultyOptionsInput = document.getElementById("difficultyOptions");
const questionsNumberInput = document.getElementById("questionsNumber");
const startQuizBtn = document.getElementById("startQuiz");
const questionsContainer = document.querySelector(".questions-container");

let currentQuiz = null;

// ============================================
// Loading state
// ============================================
function showLoading() {
  questionsContainer.innerHTML = `
    <div class="loading-overlay">
      <div class="loading-spinner"></div>
      <p class="loading-text">Loading Questions...</p>
    </div>
  `;
}

function hideLoading() {
  const overlay = questionsContainer.querySelector(".loading-overlay");
  if (overlay) overlay.remove();
}

// ============================================
// Error state
// ============================================
function showError(message) {
  questionsContainer.innerHTML = `
    <div class="game-card error-card">
      <div class="error-icon">
        <i class="fa-solid fa-triangle-exclamation"></i>
      </div>
      <h3 class="error-title">Oops! Something went wrong</h3>
      <p class="error-message">${message}</p>
      <button class="btn-play retry-btn">
        <i class="fa-solid fa-rotate-right"></i> Try Again
      </button>
    </div>
  `;

  const retryBtn = questionsContainer.querySelector(".retry-btn");
  retryBtn.addEventListener("click", resetToStart);
}

// ============================================
// Form validation
// ============================================
function validateForm() {
  const value = questionsNumberInput.value;

  if (!value) {
    return { isValid: false, error: "Please enter the number of questions." };
  }

  const numberValue = Number(value);

  if (numberValue < 1) {
    return { isValid: false, error: "Please enter at least 1 question." };
  }

  if (numberValue > 50) {
    return { isValid: false, error: "You can request a maximum of 50 questions." };
  }

  return { isValid: true, error: null };
}

function showFormError(message) {
  const existingError = quizOptionsForm.querySelector(".form-error");
  if (existingError) existingError.remove();

  const errorDiv = document.createElement("div");
  errorDiv.className = "form-error";
  errorDiv.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${message}`;

  startQuizBtn.insertAdjacentElement("beforebegin", errorDiv);

  setTimeout(() => {
    errorDiv.style.transition = "opacity 0.3s ease";
    errorDiv.style.opacity = "0";
    setTimeout(() => errorDiv.remove(), 300);
  }, 3000);
}

// ============================================
// Reset custom selects back to their defaults
// (quizOptionsForm.reset() only resets native inputs, not the
// custom-select display text/icon, so we handle that here too)
// ============================================
function resetCustomSelects() {
  document.querySelectorAll(".custom-select").forEach((select) => {
    const options = select.querySelectorAll(".custom-select-option");
    const defaultOption = options[0];
    if (!defaultOption) return;

    const trigger = select.querySelector(".custom-select-trigger");
    const textSpan = trigger.querySelector(".custom-select-text");
    const iconSpan = trigger.querySelector(".custom-select-icon");
    const hiddenInput = select.parentElement.querySelector('input[type="hidden"]');

    const value = defaultOption.dataset.value;
    const icon = defaultOption.querySelector("i").outerHTML;
    const text = defaultOption.textContent.trim();

    select.dataset.value = value;
    if (hiddenInput) hiddenInput.value = value;
    textSpan.textContent = text;
    iconSpan.innerHTML = icon;

    options.forEach((option) => option.classList.remove("selected"));
    defaultOption.classList.add("selected");
  });
}

function resetToStart() {
  questionsContainer.innerHTML = "";
  quizOptionsForm.reset();
  resetCustomSelects();
  quizOptionsForm.classList.remove("hidden");
  currentQuiz = null;
}

// ============================================
// Main quiz flow
// ============================================
async function startQuiz() {
  const { isValid, error } = validateForm();

  if (!isValid) {
    showFormError(error);
    return;
  }

  // Unlock audio here, while we're still inside the click/keydown handler
  // (a user gesture), so the automatic countdown tick sound isn't blocked
  // later by the browser's autoplay policy.
  soundManager.getContext();

  const name = playerNameInput.value;
  const category = categoryMenuInput.value;
  const difficulty = difficultyOptionsInput.value;
  const numberOfQuestions = questionsNumberInput.value;

  currentQuiz = new Quiz(name, difficulty, numberOfQuestions, category);

  quizOptionsForm.classList.add("hidden");
  showLoading();

  try {
    const questions = await currentQuiz.getQuestions();
    hideLoading();

    if (!questions || questions.length === 0) {
      showError("No questions were found for these settings. Please try again.");
      return;
    }

    new Question(currentQuiz, questionsContainer, resetToStart);
  } catch (err) {
    hideLoading();
    showError(err.message || "Failed to load questions. Please try again.");
  }
}

// ============================================
// Event Listeners
// ============================================
startQuizBtn.addEventListener("click", startQuiz);

questionsNumberInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    startQuiz();
  }
});
