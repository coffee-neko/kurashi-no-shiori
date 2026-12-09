"use strict";

(() => {

    // 教材と画面の一時状態
    let lesson = null;
    let category = null;
    let currentStage = "intro";

    // チェックした項目を一時保持
    const selectedItems = new Set();

    const stage = document.getElementById("lesson-stage");
    const actions = document.getElementById("lesson-actions");
    const content = document.getElementById("lesson-content");
    const message = document.getElementById("lesson-message");

    // 要素を作成する共通処理
    function createElement(tag, text, className) {
        const element = document.createElement(tag);

        if (text !== undefined) {
            element.textContent = text;
        }

        if (className) {
            element.className = className;
        }

        return element;
    }

    // 操作ボタンの作成
    function addButton(text, handler, primary = false) {
        const button = createElement(
            "button",
            text,
            primary
                ? "button button-primary"
                : "button button-secondary"
        );

        button.type = "button";
        button.addEventListener("click", handler);

        actions.appendChild(button);
    }

    // 移動用リンクの作成
    function addLink(text, href, primary = false) {
        const link = createElement(
            "a",
            text,
            primary
                ? "button button-primary"
                : "button button-secondary"
        );

        link.href = href;
        actions.appendChild(link);
    }

    // 教材一覧へのURL
    function categoryUrl() {
        return "./category.html?id=" +
            encodeURIComponent(category.id);
    }

    // 教材説明
    function renderIntro() {

        stage.appendChild(
            createElement("h2", "この教材について")
        );

        stage.appendChild(
            createElement("p", lesson.description)
        );

        stage.appendChild(
            createElement(
                "p",
                "自分のペースで取り組んでください。",
                "note"
            )
        );

        addButton(
            "はじめる",
            () => showStage("practice"),
            true
        );

        addLink("教材一覧へ戻る", categoryUrl());
        addLink("ホームへ戻る", "./index.html");
    }

    // チェックリスト形式の練習
    function renderChecklistPractice() {

        stage.appendChild(
            createElement("h2", "持ち物を確認しよう")
        );

        stage.appendChild(
            createElement("p", lesson.instruction)
        );

        const list = createElement(
            "div",
            undefined,
            "checklist"
        );

        lesson.items.forEach((item, index) => {

            const label = createElement(
                "label",
                undefined,
                "checklist-item"
            );

            const checkbox = document.createElement("input");

            checkbox.type = "checkbox";
            checkbox.checked = selectedItems.has(index);

            checkbox.addEventListener("change", () => {

                if (checkbox.checked) {
                    selectedItems.add(index);
                } else {
                    selectedItems.delete(index);
                }

            });

            label.appendChild(checkbox);
            label.appendChild(createElement("span", item));

            list.appendChild(label);
        });

        stage.appendChild(list);

        stage.appendChild(
            createElement(
                "p",
                "すべてチェックしなくても進めます。",
                "note"
            )
        );
    }

    // チェック結果の表示
    function renderChecklistResult() {

        stage.appendChild(
            createElement("h2", "振り返ってみよう")
        );

        const checked = lesson.items.filter(
            (_, index) => selectedItems.has(index)
        );

        const unchecked = lesson.items.filter(
            (_, index) => !selectedItems.has(index)
        );

        appendResultList("選んだ項目", checked);
        appendResultList("選ばなかった項目", unchecked);

        stage.appendChild(
            createElement(
                "p",
                lesson.reflection,
                "note"
            )
        );
    }

    // 振り返り用の一覧表示
    function appendResultList(title, items) {

        stage.appendChild(createElement("h3", title));

        if (items.length === 0) {
            stage.appendChild(createElement("p", "なし"));
            return;
        }

        const list = createElement(
            "ul",
            undefined,
            "result-list"
        );

        items.forEach(item => {
            list.appendChild(createElement("li", item));
        });

        stage.appendChild(list);
    }

    // 教材形式ごとの処理
    const lessonTypes = {
        checklist: {
            practice: renderChecklistPractice,
            result: renderChecklistResult
        }
    };

    // 共通教材の画面切り替え
    function showStage(nextStage, moveFocus = true) {

        currentStage = nextStage;

        stage.replaceChildren();
        actions.replaceChildren();

        const renderer = lessonTypes[lesson.type];

        switch (currentStage) {

            case "intro":

                renderIntro();
                break;

            case "practice":

                renderer.practice();

                addButton(
                    "確認する",
                    () => showStage("result"),
                    true
                );

                addButton(
                    "前へ",
                    () => showStage("intro")
                );

                addLink("ホームへ戻る", "./index.html");

                break;

            case "result":

                renderer.result();

                addButton("もう一度やってみる", () => {

                    selectedItems.clear();
                    showStage("practice");

                }, true);

                addButton(
                    "前へ",
                    () => showStage("practice")
                );

                addLink("教材一覧へ戻る", categoryUrl());
                addLink("ホームへ戻る", "./index.html");

                break;
        }

        // 画面切り替え後の読み上げ・操作への配慮
        if (moveFocus) {

            const heading = stage.querySelector("h2");

            if (heading) {
                heading.tabIndex = -1;
                heading.focus();
            }
        }
    }

    // 中断時の確認ダイアログ
    function confirmLeave(href) {

        const dialog = document.createElement("dialog");

        dialog.className = "leave-dialog";

        const heading = createElement(
            "h2",
            "教材を中断しますか？"
        );

        heading.id = "leave-dialog-title";

        dialog.setAttribute(
            "aria-labelledby",
            heading.id
        );

        dialog.appendChild(heading);

        dialog.appendChild(
            createElement(
                "p",
                "ここまでの操作内容は保存されません。"
            )
        );

        const buttons = createElement(
            "div",
            undefined,
            "lesson-actions"
        );

        const continueButton = createElement(
            "button",
            "続ける",
            "button button-primary"
        );

        continueButton.type = "button";

        continueButton.addEventListener("click", () => {
            dialog.close();
        });

        const leaveButton = createElement(
            "button",
            "やめる",
            "button button-secondary"
        );

        leaveButton.type = "button";

        leaveButton.addEventListener("click", () => {

            selectedItems.clear();
            window.location.assign(href);

        });

        buttons.appendChild(continueButton);
        buttons.appendChild(leaveButton);
        dialog.appendChild(buttons);

        dialog.addEventListener("close", () => {
            dialog.remove();
        }, { once: true });

        document.body.appendChild(dialog);

        dialog.showModal();
        continueButton.focus();
    }

    // 未確認の入力がある場合のみ中断確認
    document.addEventListener("click", event => {

        const link = event.target.closest("a[href]");

        if (!link || event.defaultPrevented) {
            return;
        }

        if (event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey) {
            return;
        }

        if (currentStage !== "result" &&
            selectedItems.size > 0) {

            event.preventDefault();

            confirmLeave(link.href);
        }
    });

    // 教材データの確認
    function isValidLesson(data) {

        return (
            data.type === "checklist" &&
            typeof data.description === "string" &&
            typeof data.instruction === "string" &&
            typeof data.reflection === "string" &&
            Array.isArray(data.items) &&
            data.items.length > 0 &&
            data.items.every(
                item => typeof item === "string" &&
                    item.trim() !== ""
            )
        );
    }

    // 教材の初期表示
    async function initializeLesson() {

        try {

            const params = new URLSearchParams(
                window.location.search
            );

            const lessonId = params.get("id");

            const catalog = await loadCatalog();

            lesson = catalog.lessons.find(
                item =>
                    item.id === lessonId &&
                    item.published === true
            );

            // 未公開・存在しない教材は表示しない
            if (!lesson) {

                message.textContent =
                    "この教材は現在利用できません。ホームへ戻って選び直してください。";

                return;
            }

            category = catalog.categories.find(
                item => item.id === lesson.categoryId
            );

            if (!category || !isValidLesson(lesson)) {
                throw new Error("教材データが正しくありません。");
            }

            document.getElementById(
                "lesson-category"
            ).textContent = category.name;

            document.getElementById(
                "lesson-title"
            ).textContent = lesson.name;

            const backLink = document.getElementById(
                "category-back-link"
            );

            backLink.href = categoryUrl();
            backLink.hidden = false;

            document.title =
                lesson.name + " | くらしのしおり";

            selectedItems.clear();

            showStage("intro", false);

            message.hidden = true;
            content.hidden = false;

        } catch (error) {

            console.error("教材の読み込みに失敗しました。", error);

            content.hidden = true;
            message.hidden = false;

            message.textContent =
                "教材情報を読み込めませんでした。ホームへ戻って、もう一度お試しください。";
        }
    }

    // 別ページへ移動するときは入力を破棄
    window.addEventListener("pagehide", () => {
        selectedItems.clear();
    });

    // ブラウザの履歴から復帰した場合も初期化
    window.addEventListener("pageshow", event => {

        if (event.persisted) {
            window.location.reload();
        }

    });

    document.addEventListener(
        "DOMContentLoaded",
        initializeLesson
    );

})();