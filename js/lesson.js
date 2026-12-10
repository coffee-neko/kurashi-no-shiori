"use strict";

(() => {

    // 教材と画面の一時状態
    let lesson = null;
    let category = null;
    let currentStage = "intro";

    // チェックした項目を一時保持
    const selectedItems = new Set();

    // ストップウォッチ教材の一時状態
    let selectedActionIndex = null;
    let predictionMinutes = null;
    let predictionInputValue = "";
    let measuredSeconds = null;
    let stopwatchStartedAt = null;
    let stopwatchTimerId = null;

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

    // ストップウォッチの表示用に秒数を整形
    function formatDuration(seconds) {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;

        return minutes + "分" +
            String(remainingSeconds).padStart(2, "0") + "秒";
    }

    // 計測中の経過秒数を取得（小数点以下は切り捨て）
    function getElapsedSeconds() {
        return Math.floor(
            (performance.now() - stopwatchStartedAt) / 1000
        );
    }

    // 表示更新用タイマーを解除
    function clearStopwatchTimer() {
        if (stopwatchTimerId !== null) {
            window.clearInterval(stopwatchTimerId);
            stopwatchTimerId = null;
        }
    }

    // ストップウォッチ教材の状態を初期化
    function resetStopwatchState() {
        clearStopwatchTimer();
        selectedActionIndex = null;
        predictionMinutes = null;
        predictionInputValue = "";
        measuredSeconds = null;
        stopwatchStartedAt = null;
    }

    // 予想時間を確認し、値または修正案内を更新
    function validatePrediction(value, message) {
        predictionInputValue = value;

        if (value === "") {
            predictionMinutes = null;
            message.textContent = "";
            return;
        }

        if (!/^\d+$/.test(value)) {
            predictionMinutes = null;
            message.textContent = "予想時間は" + lesson.predictionMin +
                "〜" + lesson.predictionMax + "分の整数で入力してください。";
            return;
        }

        const minutes = Number(value);

        if (minutes < lesson.predictionMin ||
            minutes > lesson.predictionMax) {
            predictionMinutes = null;
            message.textContent = "予想時間は" + lesson.predictionMin +
                "〜" + lesson.predictionMax + "分で入力してください。";
            return;
        }

        predictionMinutes = minutes;
        message.textContent = "";
    }

    // 入力値があるが、予想時間として確定できていないか確認
    function hasInvalidPrediction() {
        return predictionInputValue !== "" && predictionMinutes === null;
    }

    // 中断確認が必要なストップウォッチ教材の操作があるか確認
    function hasStopwatchProgress() {
        return selectedActionIndex !== null ||
            predictionInputValue !== "" ||
            measuredSeconds !== null ||
            stopwatchStartedAt !== null;
    }

    // 計測中は画面移動せず、停止してから進むよう案内
    function showStopwatchRunningNotice() {
        const notice = stage.querySelector(".stopwatch-notice");

        if (notice) {
            notice.focus();
            return;
        }

        const message = createElement(
            "p",
            "計測中です。「停止」を押してから画面を移動してください。",
            "note stopwatch-notice"
        );

        message.tabIndex = -1;
        stage.appendChild(message);
        message.focus();
    }

    // 不正な予想入力を修正してから振り返りへ進むよう案内
    function showInvalidPredictionNotice() {
        const notice = stage.querySelector(".prediction-notice");

        if (notice) {
            notice.focus();
            return;
        }

        const message = createElement(
            "p",
            "予想時間を修正するか、入力欄を空にしてから確認してください。",
            "note prediction-notice"
        );

        message.tabIndex = -1;
        stage.appendChild(message);
        message.focus();
    }

    // ストップウォッチ形式の練習
    function renderStopwatchPractice() {
        stage.appendChild(createElement("h2", lesson.instruction));

        const actionGroup = createElement("div");
        actionGroup.appendChild(createElement("h3", "行動を選ぶ"));
        const actionButtons = [];

        lesson.actions.forEach((action, index) => {
            const button = createElement(
                "button", action, "button button-secondary"
            );

            button.type = "button";
            button.setAttribute("aria-pressed", "false");
            button.addEventListener("click", () => {
                selectedActionIndex = selectedActionIndex === index
                    ? null
                    : index;

                actionButtons.forEach((item, itemIndex) => {
                    const selected = itemIndex === selectedActionIndex;
                    item.classList.toggle("button-primary", selected);
                    item.classList.toggle("button-secondary", !selected);
                    item.setAttribute("aria-pressed", String(selected));
                });
            });

            if (selectedActionIndex === index) {
                button.classList.remove("button-secondary");
                button.classList.add("button-primary");
                button.setAttribute("aria-pressed", "true");
            }

            actionButtons.push(button);
            actionGroup.appendChild(button);
        });

        stage.appendChild(actionGroup);

        const predictionGroup = createElement("div");

        const predictionLabel = createElement(
            "label", "予想時間（分）"
        );
        const predictionInput = document.createElement("input");
        const predictionMessage = createElement("p", undefined, "note");

        predictionInput.type = "number";
        predictionInput.min = String(lesson.predictionMin);
        predictionInput.max = String(lesson.predictionMax);
        predictionInput.step = "1";
        predictionInput.inputMode = "numeric";
        predictionInput.value = predictionInputValue;
        predictionInput.addEventListener("input", () => {
            validatePrediction(predictionInput.value.trim(), predictionMessage);
        });

        if (predictionInputValue !== "") {
            validatePrediction(predictionInputValue, predictionMessage);
        }

        predictionLabel.appendChild(predictionInput);
        predictionGroup.appendChild(predictionLabel);
        predictionGroup.appendChild(predictionMessage);
        stage.appendChild(predictionGroup);

        const stopwatchGroup = createElement("div");
        stopwatchGroup.appendChild(createElement("h3", "ストップウォッチ"));

        const timeDisplay = createElement(
            "p",
            measuredSeconds === null
                ? "未計測"
                : formatDuration(measuredSeconds)
        );
        timeDisplay.setAttribute("role", "timer");

        const startButton = createElement(
            "button", "開始", "button button-primary"
        );
        const stopButton = createElement(
            "button", "停止", "button button-secondary"
        );

        startButton.type = "button";
        stopButton.type = "button";
        stopButton.disabled = true;

        startButton.addEventListener("click", () => {
            if (stopwatchStartedAt !== null) {
                return;
            }

            // 再計測時は前回の計測値を置き換える
            measuredSeconds = null;
            stopwatchStartedAt = performance.now();
            timeDisplay.textContent = formatDuration(0);
            startButton.disabled = true;
            stopButton.disabled = false;

            clearStopwatchTimer();
            stopwatchTimerId = window.setInterval(() => {
                timeDisplay.textContent = formatDuration(getElapsedSeconds());
            }, 250);
        });

        stopButton.addEventListener("click", () => {
            if (stopwatchStartedAt === null) {
                return;
            }

            measuredSeconds = getElapsedSeconds();
            stopwatchStartedAt = null;
            clearStopwatchTimer();
            timeDisplay.textContent = formatDuration(measuredSeconds);
            startButton.disabled = false;
            stopButton.disabled = true;
        });

        stopwatchGroup.appendChild(timeDisplay);
        stopwatchGroup.appendChild(startButton);
        stopwatchGroup.appendChild(stopButton);
        stage.appendChild(stopwatchGroup);
        stage.appendChild(createElement("p", lesson.note, "note"));
    }

    // ストップウォッチ形式の振り返り
    function renderStopwatchResult() {
        stage.appendChild(createElement("h2", "振り返ってみよう"));

        const action = selectedActionIndex === null
            ? "選択なし"
            : lesson.actions[selectedActionIndex];
        const prediction = predictionMinutes === null
            ? "予想なし"
            : predictionMinutes + "分";
        const measurement = measuredSeconds === null
            ? "計測なし"
            : formatDuration(measuredSeconds);

        stage.appendChild(createElement("p", "行動：" + action));
        stage.appendChild(createElement("p", "予想：" + prediction));
        stage.appendChild(createElement("p", "計測：" + measurement));

        if (predictionMinutes !== null && measuredSeconds !== null) {
            const difference = measuredSeconds - predictionMinutes * 60;
            const sign = difference > 0 ? "+" : difference < 0 ? "-" : "±";

            stage.appendChild(
                createElement(
                    "p",
                    "予想との差：" + sign +
                        formatDuration(Math.abs(difference))
                )
            );
        }

        stage.appendChild(createElement("p", lesson.reflection, "note"));
    }

    // 教材形式ごとの処理
    const lessonTypes = {
        checklist: {
            practice: renderChecklistPractice,
            result: renderChecklistResult
        },
        stopwatch: {
            practice: renderStopwatchPractice,
            result: renderStopwatchResult
        }
    };

    // 共通教材の画面切り替え
    function showStage(nextStage, moveFocus = true) {

        if (lesson.type === "stopwatch" &&
            currentStage === "practice" &&
            stopwatchStartedAt !== null &&
            (nextStage === "intro" || nextStage === "result")) {
            showStopwatchRunningNotice();
            return;
        }

        if (lesson.type === "stopwatch" &&
            currentStage === "practice" &&
            nextStage === "result" &&
            hasInvalidPrediction()) {
            showInvalidPredictionNotice();
            return;
        }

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

                    if (lesson.type === "stopwatch") {
                        resetStopwatchState();
                    } else {
                        selectedItems.clear();
                    }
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
            resetStopwatchState();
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

        const hasUnfinishedProgress = selectedItems.size > 0 ||
            (lesson && lesson.type === "stopwatch" &&
                hasStopwatchProgress());

        if (currentStage !== "result" && hasUnfinishedProgress) {

            event.preventDefault();

            confirmLeave(link.href);
        }
    });

    // 教材データの確認
    function isValidLesson(data) {

        if (data.type === "stopwatch") {
            return (
                typeof data.description === "string" &&
                typeof data.instruction === "string" &&
                typeof data.reflection === "string" &&
                typeof data.note === "string" &&
                Array.isArray(data.actions) &&
                data.actions.length > 0 &&
                data.actions.every(
                    action => typeof action === "string" &&
                        action.trim() !== ""
                ) &&
                Number.isInteger(data.predictionMin) &&
                Number.isInteger(data.predictionMax) &&
                data.predictionMin >= 1 &&
                data.predictionMin <= data.predictionMax
            );
        }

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
            resetStopwatchState();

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
        resetStopwatchState();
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
