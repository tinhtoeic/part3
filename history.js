document.addEventListener("DOMContentLoaded", function () {
  const historyList = document.getElementById("history-list");
  const backButton = document.getElementById("back-to-home");
  const userProfile = document.getElementById("user-profile");

  let currentUser = null;

  function checkAuth() {
    const savedUser = localStorage.getItem("currentUser");
    if (!savedUser) {
      alert("Vui lòng đăng nhập để xem lịch sử làm bài");
      window.location.href = "index.html";
      return false;
    }

    currentUser = JSON.parse(savedUser);
    displayUserProfile();
    return true;
  }

  function displayUserProfile() {
    userProfile.innerHTML = `
      <img src="${currentUser.picture}" alt="Avatar" class="user-avatar">
      <span>${currentUser.name}</span>
      <button id="logout-btn" class="logout-button">Đăng xuất</button>
    `;

    document.getElementById("logout-btn").addEventListener("click", logout);
  }

  function logout() {
    firebase
      .auth()
      .signOut()
      .then(() => {
        localStorage.removeItem("currentUser");
        window.location.href = "index.html";
      });
  }

  async function loadHistory() {
    try {
      historyList.innerHTML =
        '<p class="loading-message">Đang tải lịch sử...</p>';

      // Sửa query để tránh lỗi index - chỉ filter theo userId
      const snapshot = await db
        .collection("testResults")
        .where("userId", "==", currentUser.uid)
        .get();

      const userResults = snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: data.timestamp?.toDate() || new Date(data.submittedAt),
        };
      });

      // Sắp xếp theo thời gian giảm dần (client-side)
      userResults.sort((a, b) => b.date - a.date);

      if (userResults.length === 0) {
        historyList.innerHTML =
          '<p class="no-history">Bạn chưa có bài làm nào.</p>';
        return;
      }

      // Nhóm kết quả theo test
      const testsMap = new Map();

      userResults.forEach((result) => {
        const testId = result.testId;
        if (!testsMap.has(testId)) {
          testsMap.set(testId, {
            testNumber: testId + 1,
            attempts: [],
          });
        }
        testsMap.get(testId).attempts.push(result);
      });

      // Hiển thị lịch sử theo từng test
      historyList.innerHTML = "";

      // Chuyển Map thành Array và sắp xếp theo test number
      const sortedTests = Array.from(testsMap.entries()).sort(
        (a, b) => a[0] - b[0]
      );

      sortedTests.forEach(([testId, testData]) => {
        const testSection = document.createElement("div");
        testSection.className = "test-section";

        // Sắp xếp attempts theo thời gian giảm dần
        testData.attempts.sort((a, b) => b.date - a.date);

        testSection.innerHTML = `
          <div class="test-header">
            <h3>Test ${testData.testNumber}</h3>
            <span class="attempt-count">${
              testData.attempts.length
            } lần làm</span>
          </div>
          <div class="attempts-list">
            ${testData.attempts
              .map(
                (attempt, index) => `
              <div class="history-item">
                <div class="history-header">
                  <h4>Lần làm ${index + 1}</h4>
                  <span class="history-date">${attempt.date.toLocaleDateString(
                    "vi-VN"
                  )} ${attempt.date.toLocaleTimeString("vi-VN")}</span>
                </div>
                <div class="history-score">Điểm: <strong>${
                  attempt.score
                }%</strong> (${attempt.correctAnswers}/${
                  attempt.totalQuestions
                } câu đúng)</div>
                <div class="history-details">
                  <span><strong>Các đoạn đã làm:</strong> ${attempt.segments.join(
                    ", "
                  )}</span>
                </div>
                ${getAttemptStats(attempt)}
              </div>
            `
              )
              .join("")}
          </div>
        `;

        historyList.appendChild(testSection);
      });
    } catch (error) {
      console.error("Error loading history:", error);
      historyList.innerHTML = `
        <div class="error-message">
          <p>Lỗi khi tải lịch sử: ${error.message}</p>
          <button onclick="location.reload()" class="control-button">Thử lại</button>
        </div>
      `;
    }
  }

  function getAttemptStats(attempt) {
    const percentage = attempt.score;
    let performance = "";

    if (percentage >= 90) {
      performance = "Xuất sắc";
    } else if (percentage >= 80) {
      performance = "Rất tốt";
    } else if (percentage >= 70) {
      performance = "Tốt";
    } else if (percentage >= 60) {
      performance = "Khá";
    } else {
      performance = "Cần cải thiện";
    }

    return `
      <div class="performance-info">
        <span class="performance-badge ${performance
          .toLowerCase()
          .replace(" ", "-")}">${performance}</span>
      </div>
    `;
  }

  backButton.addEventListener("click", () => {
    window.location.href = "index.html";
  });

  // Initialize
  if (checkAuth()) {
    loadHistory();
  }
});
