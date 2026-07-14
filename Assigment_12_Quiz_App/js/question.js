/**
 * ============================================
 * QUESTION CLASS
 * ============================================
 *
 * This class handles displaying and interacting with a single question.
 */

import soundManager from "./sound.js";

const QUESTION_TIME_LIMIT = 30; // seconds
const TICK_SOUND_THRESHOLD = 5; // seconds remaining at which the tick sound starts
const EXIT_ANIMATION_MS = 400; // matches .question-card.exit transition in style.css
const ANSWER_REVEAL_DELAY_MS = 1500; // time to look at the highlighted answer before moving on

const DIFFICULTY_ICONS = {
  easy: "fa-face-smile",
  medium: "fa-face-meh",
  hard: "fa-skull",
};

export default class Question {
  constructor(quiz, container, onQuizEnd) {
    this.quiz = quiz;
    this.container = container;
    this.onQuizEnd = onQuizEnd;

    this.questionData = quiz.getCurrentQuestion();
    this.index = quiz.currentQuestionIndex;

    this.question = this.decodeHtml(this.questionData.question);
    this.correctAnswer = this.decodeHtml(this.questionData.correct_answer);
    this.category = this.decodeHtml(this.questionData.category);
    this.wrongAnswers = this.questionData.incorrect_answers.map((answer) =>
      this.decodeHtml(answer)
    );

    this.allAnswers = this.shuffleAnswers();

    this.answered = false;
    this.timerInterval = null;
    this.timeRemaining = QUESTION_TIME_LIMIT;

    // Bound once so the same reference can be added/removed from the listener.
    this.handleKeydown = this.handleKeydown.bind(this);

    this.displayQuestion();
  }

  // The API sends text with HTML entities (e.g. &amp;, &#039;) - decode them
  // back into readable characters.
  decodeHtml(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return doc.documentElement.textContent;
  }

  // Escapes text before it's inserted back into an HTML string, so answers
  // containing characters like & " < > can't break the markup.
  escapeHtml(text) {
    return String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  shuffleAnswers() {
    const answers = [...this.wrongAnswers, this.correctAnswer];

    for (let i = answers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [answers[i], answers[j]] = [answers[j], answers[i]];
    }

    return answers;
  }

  getProgress() {
    return Math.round(((this.index + 1) / this.quiz.numberOfQuestions) * 100);
  }

  displayQuestion() {
    const difficultyIcon = DIFFICULTY_ICONS[this.quiz.difficulty] || "fa-face-smile";

    const answersHtml = this.allAnswers
      .map(
        (answer, i) => `
          <button class="answer-btn" data-answer="${this.escapeHtml(answer)}">
            <span class="answer-key">${i + 1}</span>
            <span class="answer-text">${this.escapeHtml(answer)}</span>
          </button>
        `
      )
      .join("");

    this.container.innerHTML = `
      <div class="game-card question-card">
        <div class="xp-bar-container">
          <div class="xp-bar-header">
            <span class="xp-label"><i class="fa-solid fa-bolt"></i> Progress</span>
            <span class="xp-value">Question ${this.index + 1}/${this.quiz.numberOfQuestions}</span>
          </div>
          <div class="xp-bar">
            <div class="xp-bar-fill" style="width: ${this.getProgress()}%"></div>
          </div>
        </div>

        <div class="stats-row">
          <div class="stat-badge category">
            <i class="fa-solid fa-bookmark"></i>
            <span>${this.escapeHtml(this.category)}</span>
          </div>
          <div class="stat-badge difficulty ${this.quiz.difficulty}">
            <i class="fa-solid ${difficultyIcon}"></i>
            <span>${this.quiz.difficulty}</span>
          </div>
          <div class="stat-badge timer">
            <i class="fa-solid fa-stopwatch"></i>
            <span class="timer-value">${this.timeRemaining}</span>s
          </div>
          <div class="stat-badge counter">
            <i class="fa-solid fa-gamepad"></i>
            <span>${this.index + 1}/${this.quiz.numberOfQuestions}</span>
          </div>
        </div>

        <h2 class="question-text">${this.escapeHtml(this.question)}</h2>

        <div class="answers-grid">
          ${answersHtml}
        </div>

        <p class="keyboard-hint">
          <i class="fa-regular fa-keyboard"></i> Press 1-4 to select
        </p>

        <div class="score-panel">
          <div class="score-item">
            <div class="score-item-label">Score</div>
            <div class="score-item-value">${this.quiz.score}</div>
          </div>
        </div>
      </div>
    `;

    this.addEventListeners();
    this.startTimer();
  }

  addEventListeners() {
    const buttons = this.container.querySelectorAll(".answer-btn");
    buttons.forEach((button) => {
      button.addEventListener("click", () => this.checkAnswer(button));
    });

    document.addEventListener("keydown", this.handleKeydown);
  }

  handleKeydown(event) {
    const validKeys = ["1", "2", "3", "4"];
    if (!validKeys.includes(event.key)) return;

    const buttons = this.container.querySelectorAll(".answer-btn");
    const button = buttons[Number(event.key) - 1];
    if (button) this.checkAnswer(button);
  }

  removeEventListeners() {
    document.removeEventListener("keydown", this.handleKeydown);
  }

  startTimer() {
    const timerValueEl = this.container.querySelector(".timer-value");
    const timerBadgeEl = this.container.querySelector(".stat-badge.timer");

    this.timerInterval = setInterval(() => {
      this.timeRemaining--;

      if (timerValueEl) {
        timerValueEl.textContent = this.timeRemaining;
      }

      if (this.timeRemaining <= 10 && timerBadgeEl) {
        timerBadgeEl.classList.add("warning");
      }

      if (this.timeRemaining <= TICK_SOUND_THRESHOLD && this.timeRemaining > 0) {
        soundManager.playTick();
      }

      if (this.timeRemaining <= 0) {
        this.stopTimer();
        this.handleTimeUp();
      }
    }, 1000);
  }

  stopTimer() {
    clearInterval(this.timerInterval);
  }

  handleTimeUp() {
    if (this.answered) return;

    this.answered = true;
    this.removeEventListeners();

    const buttons = this.container.querySelectorAll(".answer-btn");
    buttons.forEach((button) => {
      if (button.dataset.answer === this.correctAnswer) {
        button.classList.add("correct");
      }
      button.classList.add("disabled");
    });

    const questionTextEl = this.container.querySelector(".question-text");
    if (questionTextEl) {
      questionTextEl.insertAdjacentHTML(
        "afterend",
        `<div class="time-up-message"><i class="fa-solid fa-clock"></i> TIME'S UP!</div>`
      );
    }

    this.animateQuestion(EXIT_ANIMATION_MS);
  }

  checkAnswer(choiceElement) {
    if (this.answered) return;

    this.answered = true;
    this.stopTimer();
    this.removeEventListeners();

    const selectedAnswer = choiceElement.dataset.answer;
    const isCorrect = selectedAnswer.toLowerCase() === this.correctAnswer.toLowerCase();

    if (isCorrect) {
      choiceElement.classList.add("correct");
      this.quiz.incrementScore();
      soundManager.playCorrect();
    } else {
      choiceElement.classList.add("wrong");
      this.highlightCorrectAnswer();
      soundManager.playWrong();
    }

    const buttons = this.container.querySelectorAll(".answer-btn");
    buttons.forEach((button) => {
      if (button !== choiceElement) {
        button.classList.add("disabled");
      }
    });

    this.animateQuestion(EXIT_ANIMATION_MS);
  }

  highlightCorrectAnswer() {
    const buttons = this.container.querySelectorAll(".answer-btn");
    buttons.forEach((button) => {
      if (button.dataset.answer === this.correctAnswer) {
        button.classList.add("correct-reveal");
      }
    });
  }

  getNextQuestion() {
    const hasNextQuestion = this.quiz.nextQuestion();

    if (hasNextQuestion) {
      new Question(this.quiz, this.container, this.onQuizEnd);
      return;
    }

    this.container.innerHTML = this.quiz.endQuiz();
    soundManager.playFinish();

    const playAgainBtn = this.container.querySelector("#playAgainBtn");
    if (playAgainBtn) {
      playAgainBtn.addEventListener("click", () => {
        if (this.onQuizEnd) this.onQuizEnd();
      });
    }
  }

  // Lets the player see the correct/wrong highlight for a moment, then
  // plays the exit animation before loading the next question / results.
  animateQuestion(duration = EXIT_ANIMATION_MS) {
    setTimeout(() => {
      const card = this.container.querySelector(".question-card");
      if (card) card.classList.add("exit");

      setTimeout(() => {
        this.getNextQuestion();
      }, duration);
    }, ANSWER_REVEAL_DELAY_MS);
  }
}
