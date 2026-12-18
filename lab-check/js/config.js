/*
  Firebase 설정 (lab-check-school 프로젝트)
  - Firebase 콘솔 > 프로젝트 설정 > 내 앱(웹) 에서 복사한 값입니다.
  - apiKey 는 비밀번호가 아니라 프로젝트 이름표라 공개돼도 괜찮습니다. 접근 제한은 database.rules.json 규칙이 맡습니다.
  - 아래를 null 로 바꾸면 "로컬 시험 모드"로 동작합니다: 같은 컴퓨터, 같은 브라우저의 탭끼리만 연동됩니다.
  - 자세한 방법은 README.md 를 보세요.
*/
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyDpWt7mm03tkoLwuvsXuQnCgvIAszkHxlw",
  authDomain: "lab-check-school.firebaseapp.com",
  databaseURL: "https://lab-check-school-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "lab-check-school",
  storageBucket: "lab-check-school.firebasestorage.app",
  messagingSenderId: "382613585085",
  appId: "1:382613585085:web:3b5a3f455bfb7713b24bd4"
};
