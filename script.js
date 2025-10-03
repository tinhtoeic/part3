document.addEventListener("DOMContentLoaded", function () {
  // Global variables
  let currentUser = null;
  const ADMIN_EMAILS = ["tinhpr556@gmail.com", "trantrinh0203@gmail.com"];
  let testCount = 0; // Thêm biến lưu số lượng test

  // DOM Elements
  const userProfile = document.getElementById("user-profile");
  const loginContainer = document.getElementById("login-container");
  const googleLoginBtn = document.getElementById("google-login-btn");
  const logoutBtn = document.getElementById("logout-btn");
  const historyBtn = document.getElementById("history-btn");
  const adminBtn = document.getElementById("admin-btn");
  const userNameDisplay = document.getElementById("user-name-display");
  const userAvatar = document.getElementById("user-avatar");
  const testGrid = document.getElementById("test-grid");
  // Thêm các biến mới cho enhanced UI
  const userEmailDisplay = document.getElementById("user-email-display");
  const totalTestsCount = document.getElementById("total-tests-count");
  const totalSegmentsCount = document.getElementById("total-segments-count");
  const totalQuestionsCount = document.getElementById("total-questions-count");
  // Kiểm tra Firebase đã được khởi tạo chưa
  function checkFirebaseInitialization() {
    if (typeof auth === "undefined" || typeof db === "undefined") {
      console.error("Firebase chưa được khởi tạo đúng cách");
      return false;
    }
    return true;
  }

  // Initialize authentication
  function initAuth() {
    if (!checkFirebaseInitialization()) {
      console.error("Không thể khởi tạo auth do Firebase chưa sẵn sàng");
      // Thử lại sau 1 giây
      setTimeout(initAuth, 1000);
      return;
    }

    console.log("Initializing authentication...");

    auth.onAuthStateChanged(async (user) => {
      console.log("Auth state changed:", user);
      if (user) {
        currentUser = {
          uid: user.uid,
          name: user.displayName,
          email: user.email,
          picture: user.photoURL,
        };
        // Lưu thông tin user vào localStorage để sử dụng trên các trang khác
        localStorage.setItem("currentUser", JSON.stringify(currentUser));
        await updateUIForUser();

        // Nếu đang ở trang chủ, render lại test grid
        if (testGrid) {
          console.log("User authenticated, rendering test grid...");
          renderTestSelection();
        }
      } else {
        currentUser = null;
        localStorage.removeItem("currentUser");
        await updateUIForUser();

        // Nếu đang ở trang chủ, render lại test grid
        if (testGrid) {
          console.log("User logged out, rendering test grid...");
          renderTestSelection();
        }
      }
    });
  }

  async function updateUIForUser() {
    console.log("Updating UI for user:", currentUser);

    if (currentUser) {
      if (userAvatar) userAvatar.src = currentUser.picture;
      if (userNameDisplay) userNameDisplay.textContent = currentUser.name;

      // Cập nhật email
      const userEmailDisplay = document.getElementById("user-email-display");
      if (userEmailDisplay) {
        userEmailDisplay.textContent = currentUser.email;
      }

      if (userProfile) userProfile.classList.remove("hidden");
      if (loginContainer) loginContainer.classList.add("hidden");

      // Show admin button for admin users
      if (adminBtn) {
        if (ADMIN_EMAILS.includes(currentUser.email)) {
          adminBtn.classList.remove("hidden");
        } else {
          adminBtn.classList.add("hidden");
        }
      }

      // Render lại test grid để cập nhật text button
      if (testGrid) {
        renderTestSelection();
      }
    } else {
      if (userProfile) userProfile.classList.add("hidden");
      if (loginContainer) loginContainer.classList.remove("hidden");
      if (adminBtn) adminBtn.classList.add("hidden");

      // Render lại test grid để cập nhật text button
      if (testGrid) {
        renderTestSelection();
      }
    }

    // Cập nhật thống kê
    await updateWelcomeStats();
  }

  async function signInWithGoogle() {
    if (!checkFirebaseInitialization()) {
      alert("Hệ thống chưa sẵn sàng. Vui lòng thử lại sau.");
      return;
    }

    try {
      googleLoginBtn.disabled = true;
      googleLoginBtn.innerHTML =
        '<span class="loading-spinner"></span> Đang đăng nhập...';

      const result = await auth.signInWithPopup(googleProvider);
      console.log("Google sign-in successful:", result.user);
    } catch (error) {
      console.error("Google sign-in error:", error);
      alert("Lỗi đăng nhập: " + error.message);
      googleLoginBtn.disabled = false;
      googleLoginBtn.innerHTML = `
        <img src="https://developers.google.com/identity/images/g-logo.png" alt="Google" class="google-logo">
        Đăng nhập với Google
      `;
    }
  }

  async function signOut() {
    if (!checkFirebaseInitialization()) {
      return;
    }

    try {
      await auth.signOut();
      console.log("User signed out successfully");
    } catch (error) {
      console.error("Sign out error:", error);
      alert("Lỗi đăng xuất: " + error.message);
    }
  }

  // Event listeners - chỉ thêm nếu element tồn tại
  if (googleLoginBtn) {
    googleLoginBtn.addEventListener("click", signInWithGoogle);
  }
  if (logoutBtn) {
    logoutBtn.addEventListener("click", signOut);
  }
  if (historyBtn) {
    historyBtn.addEventListener("click", () => {
      window.location.href = "history.html";
    });
  }
  if (adminBtn) {
    adminBtn.addEventListener("click", () => {
      window.location.href = "admin.html";
    });
  }

  // Phần cho trang index.html - Test grid
  if (testGrid) {
    console.log("Test grid found, initializing homepage...");

    // Load test count và khởi tạo auth
    initializeHomepage();

    async function initializeHomepage() {
      try {
        // Đầu tiên load test count
        await loadTestCount();

        // Cập nhật thống kê welcome
        await updateWelcomeStats();

        // Sau đó khởi tạo auth
        if (checkFirebaseInitialization()) {
          initAuth();
        } else {
          // Nếu Firebase chưa sẵn sàng, thử lại sau
          console.log("Firebase not ready, retrying...");
          setTimeout(initializeHomepage, 500);
        }
      } catch (error) {
        console.error("Error initializing homepage:", error);
        testGrid.innerHTML = "<p>Lỗi khởi tạo trang. Vui lòng tải lại.</p>";
      }
    }
    // Thêm hàm mới để cập nhật thống kê
    async function updateWelcomeStats() {
      try {
        // Giả sử mỗi test có 13 đoạn (từ 32-34 đến 69-71)
        const segmentsPerTest = 13;
        const questionsPerSegment = 3; // Mỗi đoạn Part 3 có 3 câu hỏi

        // Cập nhật các thống kê
        const totalTestsElement = document.getElementById("total-tests-count");
        const totalSegmentsElement = document.getElementById(
          "total-segments-count"
        );
        const totalQuestionsElement = document.getElementById(
          "total-questions-count"
        );

        if (totalTestsElement) {
          totalTestsElement.textContent = testCount;
        }
        if (totalSegmentsElement) {
          totalSegmentsElement.textContent = testCount * segmentsPerTest;
        }
        if (totalQuestionsElement) {
          totalQuestionsElement.textContent =
            testCount * segmentsPerTest * questionsPerSegment;
        }

        // Cập nhật email người dùng nếu đã đăng nhập
        if (currentUser && document.getElementById("user-email-display")) {
          document.getElementById("user-email-display").textContent =
            currentUser.email;
        }
      } catch (error) {
        console.error("Error updating welcome stats:", error);
      }
    }
    async function loadTestCount() {
      try {
        console.log("Loading test count...");
        const response = await fetch("data/test-count.json");
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        testCount = data.count;
        console.log("Test count loaded:", testCount);

        // Render test grid ngay lập tức (không cần chờ auth)
        renderTestSelection();
      } catch (error) {
        console.error("Error loading test count:", error);
        testGrid.innerHTML = `
          <div class="error-message">
            <p>Lỗi khi tải dữ liệu test. Vui lòng thử lại sau.</p>
            <button onclick="location.reload()" class="control-button">Tải lại trang</button>
          </div>
        `;
      }
    }

    function renderTestSelection() {
      if (!testGrid) return;

      console.log(
        "Rendering test selection, test count:",
        testCount,
        "User:",
        currentUser
      );

      testGrid.innerHTML = "";

      if (testCount === 0) {
        testGrid.innerHTML = "<p>Không có test nào.</p>";
        return;
      }

      for (let i = 0; i < testCount; i++) {
        const testCard = document.createElement("div");
        testCard.className = "enhanced-test-card";
        testCard.innerHTML = `
      <div class="test-number">${i + 1}</div>
      <div class="test-title">Test ${i + 1}</div>
      <div class="test-description">Luyện tập kỹ năng nghe TOEIC Part 3</div>
      <button class="start-test-button">
        <span class="icon">🚀</span>
        <span class="text">${
          currentUser ? "Bắt Đầu Làm Bài" : "Đăng Nhập Để Làm Bài"
        }</span>
      </button>
    `;

        testCard.addEventListener("click", function () {
          handleTestSelection(i);
        });

        // Thêm hiệu ứng hover cho button
        const button = testCard.querySelector(".start-test-button");
        testCard.addEventListener("mouseenter", () => {
          if (button) {
            button.style.transform = "translateY(-2px)";
            button.style.boxShadow = "0 5px 15px rgba(67, 97, 238, 0.4)";
          }
        });

        testCard.addEventListener("mouseleave", () => {
          if (button) {
            button.style.transform = "translateY(0)";
            button.style.boxShadow = "none";
          }
        });

        testGrid.appendChild(testCard);
      }
    }

    function handleTestSelection(testIndex) {
      console.log("Test selected:", testIndex, "User:", currentUser);

      if (!currentUser) {
        alert("Vui lòng đăng nhập để làm bài test");
        return;
      }

      // Chuyển đến trang test với parameter
      window.location.href = `test.html?test=${testIndex}`;
    }
  }

  // Phần cho trang test.html
  if (document.getElementById("name-input")) {
    console.log("Initializing test page...");

    // Đợi Firebase khởi tạo trước
    const initTest = setInterval(() => {
      if (checkFirebaseInitialization()) {
        clearInterval(initTest);
        startTestPage();
      }
    }, 100);

    function startTestPage() {
      // Kiểm tra authentication trước khi khởi tạo test page
      auth.onAuthStateChanged((user) => {
        if (user) {
          currentUser = {
            uid: user.uid,
            name: user.displayName,
            email: user.email,
            picture: user.photoURL,
          };
          localStorage.setItem("currentUser", JSON.stringify(currentUser));
          initTestPage();
        } else {
          alert("Vui lòng đăng nhập để làm bài test");
          window.location.href = "index.html";
        }
      });
    }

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
    const userGreeting = document.getElementById("user-greeting");

    // State variables
    let currentTest = null;
    let selectedSegments = [];
    let currentSegmentIndex = 0;
    let userAnswers = {};
    let testSubmitted = false;

    async function initTestPage() {
      console.log("Initializing test page for user:", currentUser);

      // Ẩn tất cả sections trước
      if (segmentSelection) segmentSelection.classList.add("hidden");
      if (testContainer) testContainer.classList.add("hidden");
      if (nameInputScreen) nameInputScreen.classList.remove("hidden");

      await loadTestData();
      updateUserInfo();
      updateUserGreeting();
      checkSavedProgress();
    }

    function updateUserInfo() {
      if (userInfo && currentUser) {
        userInfo.textContent = `Người dùng: ${currentUser.name}`;
      }
    }

    function updateUserGreeting() {
      if (userGreeting && currentUser) {
        userGreeting.textContent = `Chào ${
          currentUser.name
        }! Bạn đã sẵn sàng làm bài Test ${currentTestIndex + 1}.`;
      }
    }

    async function loadTestData() {
      try {
        console.log("Loading test data for test:", currentTestIndex + 1);
        const response = await fetch(`data/test${currentTestIndex + 1}.json`);
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        currentTest = await response.json();
        if (!currentTest || !currentTest.segments) {
          throw new Error("Invalid test data");
        }
        console.log("Test data loaded successfully");
      } catch (error) {
        console.error("Error loading test data:", error);
        alert("Lỗi khi tải dữ liệu bài test");
        window.location.href = "index.html";
      }
    }

    function showSegmentSelection() {
      if (!currentUser) {
        alert("Vui lòng đăng nhập để làm bài test");
        return;
      }
      if (nameInputScreen) nameInputScreen.classList.add("hidden");
      if (segmentSelection) segmentSelection.classList.remove("hidden");
      renderSegmentSelection();
    }

    function checkSavedProgress() {
      const savedProgress = localStorage.getItem("toeicListeningProgress");
      if (savedProgress) {
        try {
          const progress = JSON.parse(savedProgress);
          if (
            progress &&
            progress.userId === currentUser.uid &&
            progress.currentTestIndex === currentTestIndex
          ) {
            const continueTest = confirm(
              `Chào mừng ${currentUser.name} quay lại! Bạn có muốn tiếp tục bài test trước đó không?`
            );
            if (continueTest) {
              loadSavedProgress(progress);
            } else {
              clearSavedProgress();
            }
          } else {
            clearSavedProgress();
          }
        } catch (e) {
          console.error("Error parsing saved progress:", e);
          clearSavedProgress();
        }
      }
    }

    function clearSavedProgress() {
      localStorage.removeItem("toeicListeningProgress");
    }

    function loadSavedProgress(progress) {
      selectedSegments = progress.selectedSegments || [];
      currentSegmentIndex = progress.currentSegmentIndex || 0;
      userAnswers = progress.userAnswers || {};
      testSubmitted = progress.testSubmitted || false;

      if (selectedSegments.length > 0) {
        if (nameInputScreen) nameInputScreen.classList.add("hidden");
        if (segmentSelection) segmentSelection.classList.add("hidden");
        if (testContainer) testContainer.classList.remove("hidden");
        loadSegment();
      }
    }

    function loadSavedProgress(progress) {
      selectedSegments = progress.selectedSegments || [];
      currentSegmentIndex = progress.currentSegmentIndex || 0;
      userAnswers = progress.userAnswers || {};
      testSubmitted = progress.testSubmitted || false;

      if (selectedSegments.length > 0) {
        if (nameInputScreen) nameInputScreen.classList.add("hidden");
        if (segmentSelection) segmentSelection.classList.add("hidden");
        if (testContainer) testContainer.classList.remove("hidden");
        loadSegment();
      }
    }

    function saveProgress() {
      if (!currentUser || !currentTest || selectedSegments.length === 0) return;
      const progress = {
        userId: currentUser.uid,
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

    async function saveTestResultToFirebase(
      score,
      correctAnswers,
      totalQuestions,
      segmentRanges
    ) {
      try {
        const testResult = {
          userId: currentUser.uid,
          userName: currentUser.name,
          userEmail: currentUser.email,
          testId: currentTestIndex,
          score: score,
          correctAnswers: correctAnswers,
          totalQuestions: totalQuestions,
          segments: segmentRanges,
          timestamp: firebase.firestore.FieldValue.serverTimestamp(),
          submittedAt: new Date().toISOString(),
        };

        await db.collection("testResults").add(testResult);
        console.log("Test result saved to Firebase");
        return true;
      } catch (error) {
        console.error("Error saving test result to Firebase:", error);
        throw error;
      }
    }

    async function saveResultsToFirebase() {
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

        await saveTestResultToFirebase(
          score,
          correctAnswers,
          totalQuestions,
          segmentRanges
        );
        return { score, correctAnswers, totalQuestions };
      } catch (error) {
        console.error("Save to Firebase error:", error);
        throw error;
      }
    }

    function showTestStatistics(userResults) {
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

    function renderSegmentSelection() {
      if (!currentTest || !currentTest.segments || !segmentGrid) return;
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

          if (startPracticeButton) {
            startPracticeButton.disabled = selectedSegments.length === 0;
          }
        });

        segmentGrid.appendChild(segmentCard);
      });

      if (startPracticeButton) {
        startPracticeButton.disabled = selectedSegments.length === 0;
      }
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
      saveProgress();
    }

    function showTestContainer() {
      if (segmentSelection) segmentSelection.classList.add("hidden");
      if (testContainer) testContainer.classList.remove("hidden");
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
      if (!questionsContainer) return;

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

      if (currentSegmentInfo)
        currentSegmentInfo.textContent = `Đoạn ${segment.range}`;
      if (progressInfo)
        progressInfo.textContent = `(${currentSegmentIndex + 1}/${
          selectedSegments.length
        })`;

      if (nextSegmentButton) {
        nextSegmentButton.disabled =
          currentSegmentIndex === selectedSegments.length - 1;
      }
      if (previousSegmentButton) {
        previousSegmentButton.disabled = currentSegmentIndex === 0;
      }
      if (submitAnswersButton) {
        submitAnswersButton.disabled =
          testSubmitted || !checkAllSegmentsCompleted();
      }

      let basePath = "";
      if (
        location.hostname === "127.0.0.1" ||
        location.hostname === "localhost"
      ) {
        basePath = "/";
      } else {
        basePath = "/part3/";
      }

      if (audioPlayer) {
        audioPlayer.src = basePath + segment.audio;
      }

      if (imageContainer) {
        if (segment.image) {
          const img = document.createElement("img");
          img.src = basePath + segment.image;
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
          if (questionsContainer) {
            questionsContainer.insertAdjacentHTML("beforeend", transcriptHTML);
          }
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

      if (submitAnswersButton) {
        submitAnswersButton.disabled = !checkAllSegmentsCompleted();
      }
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

    async function calculateAndShowResults() {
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
      if (questionsContainer) {
        questionsContainer.insertAdjacentHTML("beforeend", resultHTML);
      }

      showAllAnswers();

      try {
        const userResults = await getUserTestResults();
        showTestStatistics(userResults);
      } catch (error) {
        console.error("Error loading user results:", error);
      }
    }

    async function getUserTestResults() {
      try {
        const snapshot = await db
          .collection("testResults")
          .where("userId", "==", currentUser.uid)
          .where("testId", "==", currentTestIndex)
          .orderBy("timestamp", "desc")
          .get();

        return snapshot.docs.map((doc) => doc.data());
      } catch (error) {
        console.error("Error getting user results:", error);
        return [];
      }
    }

    async function submitAnswers() {
      if (!checkAllSegmentsCompleted()) {
        alert("Vui lòng hoàn thành tất cả câu hỏi");
        return;
      }

      try {
        if (submitAnswersButton) {
          submitAnswersButton.innerHTML =
            '<span class="loading-spinner"></span> Đang lưu...';
          submitAnswersButton.disabled = true;
        }

        await saveResultsToFirebase();

        testSubmitted = true;
        if (submitAnswersButton) {
          submitAnswersButton.textContent = "Đã nộp bài";
        }

        await calculateAndShowResults();
        renderCurrentSegmentQuestions();

        clearSavedProgress();
      } catch (error) {
        if (submitAnswersButton) {
          submitAnswersButton.innerHTML = "Nộp Bài Tất Cả";
          submitAnswersButton.disabled = false;
        }
        alert("Lỗi khi lưu kết quả: " + error.message);
      }
    }

    function nextSegment() {
      if (currentSegmentIndex < selectedSegments.length - 1) {
        currentSegmentIndex++;
        loadSegment();
        if (audioPlayer) audioPlayer.play();
        saveProgress();
      }
    }

    function previousSegment() {
      if (currentSegmentIndex > 0) {
        currentSegmentIndex--;
        loadSegment();
        if (audioPlayer) audioPlayer.play();
        saveProgress();
      }
    }

    function playSegmentAgain() {
      if (audioPlayer) {
        audioPlayer.currentTime = 0;
        audioPlayer.play();
      }
    }

    // Event listeners với optional chaining
    if (audioPlayer) {
      audioPlayer.addEventListener("timeupdate", function () {
        const progress = (audioPlayer.currentTime / audioPlayer.duration) * 100;
        if (progressBar) progressBar.style.width = progress + "%";
      });
    }

    if (progressBar && progressBar.parentElement) {
      progressBar.parentElement.addEventListener("click", function (e) {
        const percent = e.offsetX / this.offsetWidth;
        if (audioPlayer)
          audioPlayer.currentTime = percent * audioPlayer.duration;
      });
    }

    if (backToTestsButton) {
      backToTestsButton.addEventListener("click", function () {
        window.location.href = "index.html";
        clearSavedProgress();
      });
    }

    if (backToSegmentsButton) {
      backToSegmentsButton.addEventListener("click", function () {
        if (testContainer) testContainer.classList.add("hidden");
        if (segmentSelection) segmentSelection.classList.remove("hidden");
        if (audioPlayer) audioPlayer.pause();
        saveProgress();
      });
    }

    if (startTestButton) {
      startTestButton.addEventListener("click", showSegmentSelection);
    }
    if (startPracticeButton) {
      startPracticeButton.addEventListener("click", startPractice);
    }
    if (nextSegmentButton) {
      nextSegmentButton.addEventListener("click", nextSegment);
    }
    if (previousSegmentButton) {
      previousSegmentButton.addEventListener("click", previousSegment);
    }
    if (playAgainButton) {
      playAgainButton.addEventListener("click", playSegmentAgain);
    }
    if (submitAnswersButton) {
      submitAnswersButton.addEventListener("click", submitAnswers);
    }

    window.addEventListener("beforeunload", function () {
      if (testContainer && !testContainer.classList.contains("hidden")) {
        saveProgress();
      }
    });

    setInterval(() => {
      if (testContainer && !testContainer.classList.contains("hidden")) {
        saveProgress();
      }
    }, 30000);
  }
});
