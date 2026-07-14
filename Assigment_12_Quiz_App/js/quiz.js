/**
 * ============================================
 * QUIZ CLASS
 * ============================================
 *
 * This class manages the entire quiz game state.
 */

export default class Quiz {
  constructor(name, difficulty, numberOfQuestions, category) {
    this.playerName = name && name.trim() ? name.trim() : "Player";
    this.difficulty = difficulty;
    this.numberOfQuestions = Number(numberOfQuestions);
    this.category = category;

    this.score = 0;
    this.questions = [];
    this.currentQuestionIndex = 0;
  }

  // Builds the OpenTDB API url from the current quiz settings.
  // Category is only added when one was chosen (empty string = "any category").
  buildApiUrl() {
    const params = new URLSearchParams();
    params.set("amount", this.numberOfQuestions);

    if (this.category) {
      params.set("category", this.category);
    }

    if (this.difficulty) {
      params.set("difficulty", this.difficulty);
    }

    return `https://opentdb.com/api.php?${params.toString()}`;
  }

  // Fetches questions from OpenTDB and stores them on the instance.
  // Throws a descriptive error for the caller (index.js) to display.
  async getQuestions() {
    const url = this.buildApiUrl();
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Could not reach the trivia server. Please check your connection.");
    }

    const data = await response.json();

    // See opentdb.com/api_config.php "Response Codes" section
    switch (data.response_code) {
      case 0:
        break;
      case 1:
        throw new Error(
          "Not enough questions for that category/amount. Try fewer questions or a different category."
        );
      case 2:
        throw new Error("Something went wrong with the quiz settings. Please try again.");
      case 5:
        throw new Error("Too many requests right now. Please wait a few seconds and try again.");
      default:
        throw new Error("Failed to load questions. Please try again.");
    }

    this.questions = data.results;
    return this.questions;
  }

  incrementScore() {
    this.score++;
  }

  // Escapes text before it's inserted back into an HTML string (used for the
  // player name in the leaderboard, since it comes from free-text user input).
  escapeHtml(text) {
    return String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  getCurrentQuestion() {
    if (this.currentQuestionIndex < this.questions.length) {
      return this.questions[this.currentQuestionIndex];
    }
    return null;
  }

  // Advances to the next question. Returns true if there is one,
  // false if the quiz is now complete.
  nextQuestion() {
    this.currentQuestionIndex++;
    return !this.isComplete();
  }

  isComplete() {
    return this.currentQuestionIndex >= this.questions.length;
  }

  getScorePercentage() {
    return Math.round((this.score / this.numberOfQuestions) * 100);
  }

  saveHighScore() {
    const scores = this.getHighScores();

    scores.push({
      name: this.playerName,
      score: this.score,
      total: this.numberOfQuestions,
      percentage: this.getScorePercentage(),
      difficulty: this.difficulty,
      date: new Date().toISOString(),
    });

    scores.sort((a, b) => b.percentage - a.percentage);

    const topScores = scores.slice(0, 10);
    localStorage.setItem("quizHighScores", JSON.stringify(topScores));
  }

  getHighScores() {
    try {
      const stored = localStorage.getItem("quizHighScores");
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      return [];
    }
  }

  isHighScore() {
    const scores = this.getHighScores();

    if (scores.length < 10) {
      return true;
    }

    const lowestScore = scores[scores.length - 1];
    return this.getScorePercentage() > lowestScore.percentage;
  }

  // Builds the results screen HTML (see index.html for the reference markup),
  // saving the score first (if it qualifies) so the leaderboard reflects it.
  endQuiz() {
    const percentage = this.getScorePercentage();
    const qualifiesAsHighScore = this.isHighScore();

    if (qualifiesAsHighScore) {
      this.saveHighScore();
    }

    const highScores = this.getHighScores();

    const leaderboardItemsHtml = highScores
      .map((entry, i) => {
        let medalClass = "";
        if (i === 0) medalClass = "gold";
        else if (i === 1) medalClass = "silver";
        else if (i === 2) medalClass = "bronze";

        return `
          <li class="leaderboard-item ${medalClass}">
            <span class="leaderboard-rank">#${i + 1}</span>
            <span class="leaderboard-name">${this.escapeHtml(entry.name)}</span>
            <span class="leaderboard-score">${entry.percentage}%</span>
          </li>
        `;
      })
      .join("");

    return `
      <div class="game-card results-card">
        <h2 class="results-title">Quiz Complete!</h2>
        <p class="results-score-display">${this.score}/${this.numberOfQuestions}</p>
        <p class="results-percentage">${percentage}% Accuracy</p>

        ${
          qualifiesAsHighScore
            ? `<div class="new-record-badge"><i class="fa-solid fa-star"></i> New High Score!</div>`
            : ""
        }

        <div class="leaderboard">
          <h4 class="leaderboard-title">
            <i class="fa-solid fa-trophy"></i> Leaderboard
          </h4>
          <ul class="leaderboard-list">
            ${leaderboardItemsHtml}
          </ul>
        </div>

        <div class="action-buttons">
          <button class="btn-restart" id="playAgainBtn">
            <i class="fa-solid fa-rotate-right"></i> Play Again
          </button>
        </div>
      </div>
    `;
  }
}
