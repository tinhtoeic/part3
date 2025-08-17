document.addEventListener("DOMContentLoaded", function () {
  // Phần cho trang index.html
  if (document.getElementById("test-grid")) {
    const testGrid = document.getElementById("test-grid");

    fetch("data/test-count.json")
      .then((response) => response.json())
      .then((data) => {
        renderTestSelection(data.count);
      })
      .catch((error) => {
        console.error("Error loading test count:", error);
        testGrid.innerHTML =
          "<p>Lỗi khi tải dữ liệu. Vui lòng thử lại sau.</p>";
      });

    function renderTestSelection(testCount) {
      testGrid.innerHTML = "";
      for (let i = 0; i < testCount; i++) {
        const testCard = document.createElement("div");
        testCard.className = "test-card";
        testCard.innerHTML = `
          <h3>Test ${i + 1}</h3>
          <p>Click để bắt đầu</p>
        `;
        testCard.addEventListener("click", function () {
          window.location.href = `test.html?test=${i}`;
        });
        testGrid.appendChild(testCard);
      }
    }
  }

  // Phần cho trang test.html
  if (document.getElementById("name-input")) {
    const urlParams = new URLSearchParams(window.location.search);
    let currentTestIndex = parseInt(urlParams.get("test")) || 0;

    // DOM Elements
    const nameInputScreen = document.getElementById("name-input");
    const segmentSelection = document.getElementById("segment-selection");
    const testContainer = document.getElementById("test-container");
    const segmentGrid = document.getElementById("segment-grid");
    const backToTestsButton = document.getElementById("back-to-tests");
    const backToSegmentsButton = document.getElementById("back-to-segments");
    const startTestButton = document.getElementById("start-test");
    const startPracticeButton = document.getElementById("start-practice");
    const nextSegmentButton = document.getElementById("next-segment");
    const playAgainButton = document.getElementById("play-again");
    const submitAnswersButton = document.getElementById("submit-answers");
    const previousSegmentButton = document.getElementById("previous-segment");
    const audioPlayer = document.getElementById("audio-player");
    const progressBar = document.getElementById("progress-bar");
    const questionsContainer = document.getElementById("questions-container");
    const imageContainer = document.getElementById("image-container");
    const currentSegmentInfo = document.getElementById("current-segment-info");
    const progressInfo = document.getElementById("progress-info");
    const userInfo = document.getElementById("user-info");
    const userNameInput = document.getElementById("user-name");

    // State variables
    let currentTest = null;
    let selectedSegments = [];
    let currentSegmentIndex = 0;
    let userAnswers = {};
    let userName = "";
    let testSubmitted = false;

    // Initialize the test page
    initTestPage();

    async function initTestPage() {
      segmentSelection.classList.add("hidden");
      testContainer.classList.add("hidden");
      nameInputScreen.classList.remove("hidden");
      await loadTestData();
      checkSavedProgress();
    }

    async function loadTestData() {
      try {
        const response = await fetch(`data/test${currentTestIndex + 1}.json`);
        currentTest = await response.json();
        if (!currentTest || !currentTest.segments) {
          window.location.href = "index.html";
        }
      } catch (error) {
        console.error("Error loading test data:", error);
        window.location.href = "index.html";
      }
    }

    function showSegmentSelection() {
      userName = userNameInput.value.trim();
      if (!userName) {
        alert("Vui lòng nhập tên của bạn");
        return;
      }
      nameInputScreen.classList.add("hidden");
      segmentSelection.classList.remove("hidden");
      renderSegmentSelection();
    }

    function checkSavedProgress() {
      const savedProgress = localStorage.getItem("toeicListeningProgress");
      if (savedProgress) {
        try {
          const progress = JSON.parse(savedProgress);
          if (
            progress &&
            progress.userName &&
            progress.currentTestIndex === currentTestIndex
          ) {
            const continueTest = confirm(
              `Chào mừng ${progress.userName} quay lại! Bạn có muốn tiếp tục bài test trước đó không?`
            );
            if (continueTest) {
              loadSavedProgress(progress);
            } else {
              clearSavedProgress();
              nameInputScreen.classList.remove("hidden");
              segmentSelection.classList.add("hidden");
              testContainer.classList.add("hidden");
            }
          } else {
            clearSavedProgress();
          }
        } catch (e) {
          clearSavedProgress();
        }
      }
    }

    function clearSavedProgress() {
      localStorage.removeItem("toeicListeningProgress");
      localStorage.removeItem("testResults");
    }

    function loadSavedProgress(progress) {
      userName = progress.userName;
      selectedSegments = progress.selectedSegments || [];
      currentSegmentIndex = progress.currentSegmentIndex || 0;
      userAnswers = progress.userAnswers || {};
      testSubmitted = progress.testSubmitted || false;

      if (selectedSegments.length > 0) {
        nameInputScreen.classList.add("hidden");
        segmentSelection.classList.add("hidden");
        testContainer.classList.remove("hidden");
        loadSegment();
        updateUserInfo();
      } else {
        nameInputScreen.classList.add("hidden");
        segmentSelection.classList.remove("hidden");
        renderSegmentSelection();
      }
    }

    function saveProgress() {
      if (!userName || !currentTest || selectedSegments.length === 0) return;
      const progress = {
        userName: userName,
        currentTestIndex: currentTestIndex,
        selectedSegments: selectedSegments,
        currentSegmentIndex: currentSegmentIndex,
        userAnswers: userAnswers,
        testSubmitted: testSubmitted,
        timestamp: new Date().getTime(),
      };
      try {
        localStorage.setItem(
          "toeicListeningProgress",
          JSON.stringify(progress)
        );
      } catch (e) {
        console.error("Error saving progress:", e);
      }
    }

    function saveTestResult(score) {
      const result = {
        testId: currentTestIndex,
        score: score,
        date: new Date().toISOString(),
        userName: userName,
      };

      const allResults = JSON.parse(
        localStorage.getItem("testResults") || "[]"
      );
      allResults.push(result);
      localStorage.setItem("testResults", JSON.stringify(allResults));
    }

    async function saveResultsToSheet() {
      const scriptUrl =
        "https://script.google.com/macros/s/AKfycbw0nSFtgqHBoGDwLWXd5NcbVX2qXf4XBunuZzTj31u9K1n2ub0nwpgXNFMcm2HQvwpJdA/exec";

      try {
        let correctAnswers = 0;
        let totalQuestions = 0;
        const segmentRanges = [];

        for (const segmentIndex of selectedSegments) {
          const segment = currentTest.segments[segmentIndex];
          segmentRanges.push(segment.range);
          const [startQ] = segment.range.split("-").map(Number);

          segment.questions.forEach((question, i) => {
            const questionNumber = startQ + i;
            const questionId = `${segment.range}-${questionNumber}`;
            if (userAnswers[questionId] === question.correct) {
              correctAnswers++;
            }
            totalQuestions++;
          });
        }

        const score = Math.round((correctAnswers / totalQuestions) * 100);

        const url = new URL(scriptUrl);
        url.searchParams.append("userName", userName);
        url.searchParams.append("testId", currentTestIndex + 1);
        url.searchParams.append("segments", segmentRanges.join(", "));
        url.searchParams.append("totalQuestions", totalQuestions);
        url.searchParams.append("correctAnswers", correctAnswers);
        url.searchParams.append("score", score);

        const response = await fetch(url, {
          method: "GET",
          redirect: "follow",
        });

        if (!response.ok) throw new Error("Network error");
        return await response.json();
      } catch (error) {
        console.error("Save error:", error);
        throw error;
      }
    }

    function showTestStatistics() {
      const allResults = JSON.parse(
        localStorage.getItem("testResults") || "[]"
      );
      const userResults = allResults.filter(
        (r) => r.testId === currentTestIndex && r.userName === userName
      );

      if (userResults.length > 0) {
        const bestScore = Math.max(...userResults.map((r) => r.score));
        const avgScore =
          userResults.reduce((sum, r) => sum + r.score, 0) / userResults.length;

        const statsHTML = `
          <div class="test-stats">
            <p>Điểm cao nhất: ${bestScore}%</p>
            <p>Điểm trung bình: ${Math.round(avgScore)}%</p>
            <p>Số lần làm: ${userResults.length}</p>
          </div>
        `;
        const resultSummary = document.querySelector(".result-summary");
        if (resultSummary) {
          resultSummary.insertAdjacentHTML("beforeend", statsHTML);
        }
      }
    }

    function updateUserInfo() {
      userInfo.textContent = `Người dùng: ${userName}`;
    }

    function renderSegmentSelection() {
      if (!currentTest || !currentTest.segments) return;
      segmentGrid.innerHTML = "";

      currentTest.segments.forEach((segment, index) => {
        const segmentCard = document.createElement("div");
        segmentCard.className = "segment-card";
        segmentCard.innerHTML = `
          <h3>Đoạn ${segment.range}</h3>
          <p>${segment.questions.length} câu hỏi</p>
        `;
        segmentCard.dataset.segmentIndex = index;

        segmentCard.addEventListener("click", function () {
          this.classList.toggle("selected");
          const segmentIndex = parseInt(this.dataset.segmentIndex);

          if (this.classList.contains("selected")) {
            if (!selectedSegments.includes(segmentIndex)) {
              selectedSegments.push(segmentIndex);
            }
          } else {
            selectedSegments = selectedSegments.filter(
              (i) => i !== segmentIndex
            );
          }

          startPracticeButton.disabled = selectedSegments.length === 0;
        });

        segmentGrid.appendChild(segmentCard);
      });

      startPracticeButton.disabled = selectedSegments.length === 0;
    }

    function startPractice() {
      if (selectedSegments.length === 0) {
        alert("Vui lòng chọn ít nhất một đoạn để luyện tập");
        return;
      }

      selectedSegments.sort((a, b) => a - b);
      currentSegmentIndex = 0;
      userAnswers = {};
      testSubmitted = false;
      showTestContainer();
      loadSegment();
      updateUserInfo();
      saveProgress();
    }

    function showTestContainer() {
      segmentSelection.classList.add("hidden");
      testContainer.classList.remove("hidden");
    }

    function checkAllQuestionsAnswered() {
      const segment =
        currentTest.segments[selectedSegments[currentSegmentIndex]];
      const [startQ] = segment.range.split("-").map(Number);

      for (let i = 0; i < segment.questions.length; i++) {
        const questionNumber = startQ + i;
        const questionId = `${segment.range}-${questionNumber}`;
        if (!userAnswers[questionId]) {
          return false;
        }
      }
      return true;
    }

    function checkAllSegmentsCompleted() {
      for (let i = 0; i < selectedSegments.length; i++) {
        const segment = currentTest.segments[selectedSegments[i]];
        const [startQ] = segment.range.split("-").map(Number);

        for (let j = 0; j < segment.questions.length; j++) {
          const questionNumber = startQ + j;
          const questionId = `${segment.range}-${questionNumber}`;
          if (!userAnswers[questionId]) {
            return false;
          }
        }
      }
      return true;
    }

    function renderCurrentSegmentQuestions() {
      questionsContainer.innerHTML = "";
      const segment =
        currentTest.segments[selectedSegments[currentSegmentIndex]];
      const [startQ] = segment.range.split("-").map(Number);

      segment.questions.forEach((question, index) => {
        const questionNumber = startQ + index;
        const questionId = `${segment.range}-${questionNumber}`;
        let optionsHTML = "";

        question.options.forEach((option, oIndex) => {
          const optionLetter = String.fromCharCode(65 + oIndex);
          const isSelected = userAnswers[questionId] === optionLetter;
          let optionClass = isSelected ? "selected" : "";

          if (testSubmitted) {
            if (optionLetter === question.correct) {
              optionClass += " correct";
            } else if (isSelected && optionLetter !== question.correct) {
              optionClass += " incorrect";
            }
          }

          optionsHTML += `
            <div class="option ${optionClass.trim()}" data-question="${questionId}" data-option="${optionLetter}">
              <strong>${optionLetter}.</strong> ${option.text}
            </div>
          `;
        });

        const questionHTML = `
          <div class="question">
            <div class="question-text">Câu ${questionNumber}. ${question.text}</div>
            <div class="options">${optionsHTML}</div>
          </div>
        `;
        questionsContainer.insertAdjacentHTML("beforeend", questionHTML);
      });

      if (!testSubmitted) {
        document.querySelectorAll(".option").forEach((option) => {
          option.addEventListener("click", handleOptionSelect);
        });
      }

      // Hiển thị transcript nếu đã nộp bài
      if (testSubmitted) {
        showTranscript();
      }
    }

    function loadSegment() {
      if (
        !currentTest ||
        !currentTest.segments ||
        selectedSegments.length === 0
      )
        return;

      const segment =
        currentTest.segments[selectedSegments[currentSegmentIndex]];
      currentSegmentInfo.textContent = `Đoạn ${segment.range}`;
      progressInfo.textContent = `(${currentSegmentIndex + 1}/${
        selectedSegments.length
      })`;

      nextSegmentButton.disabled =
        currentSegmentIndex === selectedSegments.length - 1;
      previousSegmentButton.disabled = currentSegmentIndex === 0;
      submitAnswersButton.disabled =
        testSubmitted || !checkAllSegmentsCompleted();

      // 🔹 Thêm phần detect basePath
      let basePath = "";
      if (
        location.hostname === "127.0.0.1" ||
        location.hostname === "localhost"
      ) {
        basePath = "/";
      } else {
        basePath = "/part3/";
      }

      audioPlayer.src = basePath + segment.audio;

      if (segment.image) {
        const img = document.createElement("img");
        img.src = basePath + segment.image; // cũng thêm basePath cho image
        img.alt = "Hình minh họa";
        img.style.maxWidth = "100%";
        img.style.height = "auto";
        img.style.borderRadius = "8px";

        img.onerror = () => {
          imageContainer.innerHTML = `
      <div class="image-error">
        <p>Không thể tải hình ảnh</p>
        <small>URL: ${basePath + segment.image}</small>
      </div>
    `;
        };

        imageContainer.innerHTML = "";
        imageContainer.appendChild(img);
      } else {
        imageContainer.innerHTML = "<p>Không có hình cho đoạn này</p>";
      }

      renderCurrentSegmentQuestions();
    }

    function showTranscript() {
      const segment =
        currentTest.segments[selectedSegments[currentSegmentIndex]];
      if (segment.transcript) {
        const existingTranscript = document.querySelector(
          ".transcript-container"
        );
        if (!existingTranscript) {
          const transcriptHTML = `
            <div class="transcript-container">
              <h3>Transcript:</h3>
              <div class="transcript-text">${segment.transcript}</div>
            </div>
          `;
          questionsContainer.insertAdjacentHTML("beforeend", transcriptHTML);
        }
      }
    }

    function handleOptionSelect(e) {
      const questionId = e.currentTarget.dataset.question;
      const optionLetter = e.currentTarget.dataset.option;

      document
        .querySelectorAll(`.option[data-question="${questionId}"]`)
        .forEach((opt) => {
          opt.classList.remove("selected");
        });

      e.currentTarget.classList.add("selected");
      userAnswers[questionId] = optionLetter;
      saveProgress();

      submitAnswersButton.disabled = !checkAllSegmentsCompleted();
    }

    function showAllAnswers() {
      selectedSegments.forEach((segmentIndex) => {
        const segment = currentTest.segments[segmentIndex];
        const [startQ] = segment.range.split("-").map(Number);

        segment.questions.forEach((question, index) => {
          const questionNumber = startQ + index;
          const questionId = `${segment.range}-${questionNumber}`;

          document
            .querySelectorAll(`.option[data-question="${questionId}"]`)
            .forEach((option) => {
              const optionLetter = option.dataset.option;
              if (optionLetter === question.correct) {
                option.classList.add("correct");
              } else if (
                optionLetter === userAnswers[questionId] &&
                userAnswers[questionId] !== question.correct
              ) {
                option.classList.add("incorrect");
              }
            });
        });
      });
    }

    function calculateAndShowResults() {
      let totalCorrect = 0;
      let totalQuestions = 0;

      selectedSegments.forEach((segmentIndex) => {
        const segment = currentTest.segments[segmentIndex];
        const [startQ] = segment.range.split("-").map(Number);

        segment.questions.forEach((question, index) => {
          const questionNumber = startQ + index;
          const questionId = `${segment.range}-${questionNumber}`;
          if (userAnswers[questionId] === question.correct) {
            totalCorrect++;
          }
          totalQuestions++;
        });
      });

      const totalScore = Math.round((totalCorrect / totalQuestions) * 100);

      const resultHTML = `
        <div class="result-summary">
          <h3>Kết quả tổng: ${totalCorrect}/${totalQuestions} câu đúng (${totalScore}%)</h3>
        </div>
      `;
      questionsContainer.insertAdjacentHTML("beforeend", resultHTML);

      showAllAnswers();
      saveTestResult(totalScore);
      showTestStatistics();
    }

    async function submitAnswers() {
      if (!checkAllSegmentsCompleted()) {
        alert("Vui lòng hoàn thành tất cả câu hỏi");
        return;
      }

      try {
        submitAnswersButton.innerHTML =
          '<span class="loading-spinner"></span> Đang lưu...';
        submitAnswersButton.disabled = true;

        await saveResultsToSheet();

        testSubmitted = true; // Đánh dấu trạng thái nộp bài
        submitAnswersButton.textContent = "Đã nộp bài";

        calculateAndShowResults();
        renderCurrentSegmentQuestions(); // Hiển thị lại câu hỏi với đáp án và transcript
      } catch (error) {
        submitAnswersButton.innerHTML = "Nộp Bài Tất Cả";
        submitAnswersButton.disabled = false;
        alert("Lỗi: " + error.message);
      }
    }

    function nextSegment() {
      if (currentSegmentIndex < selectedSegments.length - 1) {
        currentSegmentIndex++;
        loadSegment();
        audioPlayer.play();
        saveProgress();
      }
    }

    function previousSegment() {
      if (currentSegmentIndex > 0) {
        currentSegmentIndex--;
        loadSegment();
        audioPlayer.play();
        saveProgress();
      }
    }

    function playSegmentAgain() {
      audioPlayer.currentTime = 0;
      audioPlayer.play();
    }

    // Event listeners
    audioPlayer.addEventListener("timeupdate", function () {
      const progress = (audioPlayer.currentTime / audioPlayer.duration) * 100;
      progressBar.style.width = progress + "%";
    });

    progressBar.parentElement.addEventListener("click", function (e) {
      const percent = e.offsetX / this.offsetWidth;
      audioPlayer.currentTime = percent * audioPlayer.duration;
    });

    userNameInput.addEventListener("keypress", function (e) {
      if (e.key === "Enter") {
        startTestButton.click();
      }
    });

    backToTestsButton.addEventListener("click", function () {
      window.location.href = "index.html";
      clearSavedProgress();
    });

    backToSegmentsButton.addEventListener("click", function () {
      testContainer.classList.add("hidden");
      segmentSelection.classList.remove("hidden");
      audioPlayer.pause();
      saveProgress();
    });

    startTestButton.addEventListener("click", showSegmentSelection);
    startPracticeButton.addEventListener("click", startPractice);
    nextSegmentButton.addEventListener("click", nextSegment);
    previousSegmentButton.addEventListener("click", previousSegment);
    playAgainButton.addEventListener("click", playSegmentAgain);
    submitAnswersButton.addEventListener("click", submitAnswers);

    window.addEventListener("beforeunload", function () {
      if (!testContainer.classList.contains("hidden")) {
        saveProgress();
      }
    });

    setInterval(() => {
      if (!testContainer.classList.contains("hidden")) {
        saveProgress();
      }
    }, 30000);
  }
});
