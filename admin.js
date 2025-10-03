document.addEventListener("DOMContentLoaded", function () {
  const ADMIN_EMAILS = ["tinhpr556@gmail.com", "trantrinh0203@gmail.com"];
  const resultsTable = document.getElementById("results-table");
  const backButton = document.getElementById("back-to-home");
  const refreshButton = document.getElementById("refresh-data");
  const exportButton = document.getElementById("export-data");
  const userProfile = document.getElementById("user-profile");

  let currentUser = null;
  let allResults = [];

  function checkAdminAuth() {
    const savedUser = localStorage.getItem("currentUser");
    if (!savedUser) {
      alert("Vui lòng đăng nhập để truy cập trang admin");
      window.location.href = "index.html";
      return false;
    }

    currentUser = JSON.parse(savedUser);

    if (!ADMIN_EMAILS.includes(currentUser.email)) {
      alert("Bạn không có quyền truy cập trang admin");
      window.location.href = "index.html";
      return false;
    }

    displayUserProfile();
    return true;
  }

  function displayUserProfile() {
    userProfile.innerHTML = `
      <img src="${currentUser.picture}" alt="Avatar" class="user-avatar">
      <span>${currentUser.name} (Admin)</span>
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

  async function loadResults() {
    try {
      resultsTable.innerHTML =
        '<p class="loading-message">Đang tải dữ liệu...</p>';

      // Sửa query để tránh lỗi index
      const snapshot = await db.collection("testResults").get();

      allResults = snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: data.timestamp?.toDate() || new Date(data.submittedAt),
        };
      });

      // Sắp xếp client-side
      allResults.sort((a, b) => b.date - a.date);

      updateStatistics();
      renderResultsTable();
    } catch (error) {
      console.error("Error loading results:", error);
      resultsTable.innerHTML = `
        <div class="error-message">
          <p>Lỗi khi tải dữ liệu: ${error.message}</p>
          <button onclick="location.reload()" class="control-button">Thử lại</button>
        </div>
      `;
    }
  }

  function updateStatistics() {
    const totalTests = allResults.length;
    const uniqueUsers = new Set(allResults.map((r) => r.userId)).size;
    const averageScore =
      totalTests > 0
        ? Math.round(
            allResults.reduce((sum, r) => sum + r.score, 0) / totalTests
          )
        : 0;

    document.getElementById("total-tests").textContent = totalTests;
    document.getElementById("total-users").textContent = uniqueUsers;
    document.getElementById("average-score").textContent = averageScore + "%";
  }

  function renderResultsTable() {
    if (allResults.length === 0) {
      resultsTable.innerHTML = '<p class="no-data">Chưa có dữ liệu nào.</p>';
      return;
    }

    // Group by user và test
    const usersMap = new Map();

    allResults.forEach((result) => {
      const userId = result.userId;
      if (!usersMap.has(userId)) {
        usersMap.set(userId, {
          userName: result.userName,
          email: result.userEmail,
          tests: new Map(),
        });
      }

      const userData = usersMap.get(userId);
      const testId = result.testId;

      if (!userData.tests.has(testId)) {
        userData.tests.set(testId, []);
      }
      userData.tests.get(testId).push(result);
    });

    let tableHTML = `
      <div class="table-container">
        <table class="results-table">
          <thead>
            <tr>
              <th>Người dùng</th>
              <th>Email</th>
              <th>Test</th>
              <th>Số lần làm</th>
              <th>Điểm cao nhất</th>
              <th>Điểm trung bình</th>
              <th>Các đoạn đã làm</th>
              <th>Số câu đúng/Tổng số</th>
              <th>Bài làm gần nhất</th>
            </tr>
          </thead>
          <tbody>
    `;

    usersMap.forEach((userData, userId) => {
      userData.tests.forEach((testResults, testId) => {
        const testNumber = testId + 1;
        const attempts = testResults.length;
        const bestScore = Math.max(...testResults.map((t) => t.score));
        const avgScore = Math.round(
          testResults.reduce((sum, t) => sum + t.score, 0) / testResults.length
        );

        // Lấy tất cả các đoạn đã làm (không trùng lặp)
        const allSegments = [
          ...new Set(testResults.flatMap((t) => t.segments)),
        ].sort();

        // Tính tổng số câu đúng và tổng số câu
        const totalCorrect = testResults.reduce(
          (sum, t) => sum + t.correctAnswers,
          0
        );
        const totalQuestions = testResults.reduce(
          (sum, t) => sum + t.totalQuestions,
          0
        );

        const latestTest = testResults.sort((a, b) => b.date - a.date)[0];

        tableHTML += `
          <tr>
            <td>${userData.userName}</td>
            <td>${userData.email || "N/A"}</td>
            <td>Test ${testNumber}</td>
            <td>${attempts}</td>
            <td>${bestScore}%</td>
            <td>${avgScore}%</td>
            <td>${allSegments.join(", ")}</td>
            <td>${totalCorrect}/${totalQuestions}</td>
            <td>${latestTest.date.toLocaleDateString("vi-VN")}</td>
          </tr>
        `;
      });
    });

    tableHTML += "</tbody></table></div>";
    resultsTable.innerHTML = tableHTML;
  }

  function exportToCSV() {
    if (allResults.length === 0) {
      alert("Không có dữ liệu để xuất");
      return;
    }

    const headers = [
      "Tên",
      "Email",
      "Bài test",
      "Đoạn đã làm",
      "Số câu đúng",
      "Tổng số câu",
      "Điểm",
      "Ngày làm",
      "Thời gian làm",
    ];

    const csvContent = [
      headers.join(","),
      ...allResults.map((result) =>
        [
          `"${result.userName}"`,
          `"${result.userEmail || ""}"`,
          `Test ${result.testId + 1}`,
          `"${result.segments.join(", ")}"`,
          result.correctAnswers,
          result.totalQuestions,
          result.score + "%",
          result.date.toLocaleDateString("vi-VN"),
          result.date.toLocaleTimeString("vi-VN"),
        ].join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `toeic_results_${new Date().toISOString().split("T")[0]}.csv`
    );
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  backButton.addEventListener("click", () => {
    window.location.href = "index.html";
  });

  refreshButton.addEventListener("click", loadResults);
  exportButton.addEventListener("click", exportToCSV);

  // Initialize
  if (checkAdminAuth()) {
    loadResults();
  }
});
