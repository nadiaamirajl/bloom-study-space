import { uiIcon } from "./icons.js";
import { renderCalendar } from "./calendar.js";
import { renderAssessments } from "./assessments.js";

import {
    renderCourses,
    renderCourseSidebar
} from "./courses.js";


const pages = [
    {
        id: "dashboard",
        icon: "overview",
        title: "Overview",
        mobileTitle: "Today",
        description: "Plan your learning at your own pace.",
        content: "Today's plan",
        detail: "Your study plan and upcoming assessments will appear here."
    },
    {
        id: "calendar",
        icon: "calendar",
        title: "Calendar",
        mobileTitle: "Calendar",
        description: "Organize your classes and study schedule.",
        content: "Study calendar",
        detail: "Your review sessions and deadlines will appear here."
    },
    {
        id: "courses",
        icon: "courses",
        title: "Courses",
        mobileTitle: "Courses",
        description: "Manage your courses and learning materials.",
        content: "Your courses",
        detail: "Manage your courses and topics."
    },
    {
        id: "assessments",
        icon: "assessments",
        title: "Assessments",
        description: "Prepare for exams, quizzes, and assignments.",
        content: "Assessment goals",
        detail: "Your assessment goals will appear here."
    },
    {
        id: "grades",
        icon: "grades",
        title: "Grades",
        description: "Track your grades and target scores.",
        content: "Grade tracker",
        detail: "Your grades and assessment weights will appear here."
    },
    {
        id: "garden",
        icon: "garden",
        title: "My garden",
        mobileTitle: "Garden",
        description: "Watch your learning progress bloom.",
        content: "Your garden",
        detail: "Your completed sessions will grow into flowers."
    },
    {
        id: "settings",
        icon: "settings",
        title: "Settings",
        description: "Personalize your study workspace.",
        content: "Preferences",
        detail: "Your study preferences will appear here."
    }
];


const desktopNav = document.getElementById("desktop-nav");
const mobileLinks = document.getElementById("mobile-links");
const moreLinks = document.getElementById("more-links");

const moreButton = document.getElementById("more-button");
const moreMenu = document.getElementById("more-menu");


function createNavLink(page, mobile = false) {

    const label = mobile
        ? page.mobileTitle
        : page.title;

    return `
        <a
            href="#${page.id}"
            class="nav-link"
            data-page="${page.id}"
        >
            ${uiIcon(page.icon)}
            <span>${label}</span>
        </a>
    `;
}


function renderNavigation() {

    desktopNav.innerHTML = pages
        .map(page => createNavLink(page))
        .join("");

    mobileLinks.innerHTML = pages
        .filter(page => page.mobileTitle)
        .map(page => createNavLink(page, true))
        .join("");

    moreLinks.innerHTML = pages
        .filter(page => !page.mobileTitle)
        .map(page => createNavLink(page))
        .join("");

    moreButton.innerHTML = `
        ${uiIcon("more")}
        <span>More</span>
    `;
}


function closeMoreMenu() {

    moreMenu.hidden = true;

    moreButton.setAttribute(
        "aria-expanded",
        "false"
    );
}


function renderPage() {

    const pageId = window.location.hash.slice(1);

    const currentPage = pages.find(
        page => page.id === pageId
    ) || pages[0];


    document.getElementById("page-title")
        .textContent = currentPage.title;

    document.getElementById("breadcrumb")
        .textContent = `My workspace / ${currentPage.title}`;

    document.getElementById("page-description")
        .textContent = currentPage.description;

    document.getElementById("content-title")
        .textContent = currentPage.content;

    document.getElementById("content-text")
        .textContent = currentPage.detail;

    document.title = `${currentPage.title} — Bloom`;


    document.querySelectorAll("[data-page]")
        .forEach(link => {

            const isActive =
                link.dataset.page === currentPage.id;

            link.classList.toggle("active", isActive);

            if (isActive) {
                link.setAttribute("aria-current", "page");
            } else {
                link.removeAttribute("aria-current");
            }

        });


    moreButton.classList.toggle(
        "active",
        !currentPage.mobileTitle
    );


    const isCourses = currentPage.id === "courses";
    const isAssessments = currentPage.id === "assessments";
    const isCalendar = currentPage.id === "calendar";


    document.getElementById("view").hidden =
        isCourses || isAssessments || isCalendar;

    document.getElementById("course-view").hidden =
        !isCourses;

    document.getElementById("assessment-view").hidden =
        !isAssessments;

    document.getElementById("calendar-view").hidden =
        !isCalendar;


    if (isCourses) {

        renderCourses();

    } else {

        renderCourseSidebar();

        const editor = document.getElementById("course-editor");

        if (editor.open) {
            editor.close();
        }

    }


    if (isAssessments) {

        renderAssessments();

    } else {

        const editor = document.getElementById("assessment-editor");

        if (editor.open) {
            editor.close();
        }

    }


    if (isCalendar) {

        renderCalendar();

    } else {

        const editor = document.getElementById("calendar-editor");

        if (editor.open) {
            editor.close();
        }

    }


    closeMoreMenu();
}


moreButton.addEventListener("click", function () {

    moreMenu.hidden = !moreMenu.hidden;

    moreButton.setAttribute(
        "aria-expanded",
        String(!moreMenu.hidden)
    );
});


moreLinks.addEventListener("click", closeMoreMenu);


document.addEventListener("keydown", function (event) {

    if (event.key === "Escape" && !moreMenu.hidden) {

        closeMoreMenu();
        moreButton.focus();

    }
});


window.addEventListener("hashchange", renderPage);


// Initialize application
renderNavigation();
renderPage();