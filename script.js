let conversation = [];

let lastAnswer = "";

let busy = false;

// Выбранное фото (data URL после сжатия) или null
let pendingPhoto = null;

const MAX_PHOTO_SIDE = 1600;

const chat = document.getElementById("chat");
const userText = document.getElementById("userText");
const typing = document.getElementById("typing");
const sendButton = document.getElementById("sendButton");
const voiceButton = document.getElementById("voiceButton");
const photoInput = document.getElementById("photoInput");
const photoPreview = document.getElementById("photoPreview");
const photoPreviewImg = document.getElementById("photoPreviewImg");

/* MESSAGES */

function addMessage(text, sender, imageUrl) {

    const message = document.createElement("div");
    message.className = `message ${sender}`;

    const name = document.createElement("div");
    name.className = "message-name";
    name.textContent = sender === "user" ? "Ты" : "Пятница";

    const bubble = document.createElement("div");
    bubble.className = "bubble";

    if (imageUrl) {
        const img = document.createElement("img");
        img.src = imageUrl;
        img.alt = "Фото задачи";
        bubble.appendChild(img);
    }

    bubble.appendChild(document.createTextNode(text));

    message.appendChild(name);
    message.appendChild(bubble);
    chat.appendChild(message);

    chat.scrollTop = chat.scrollHeight;
}

function setBusy(value) {
    busy = value;
    sendButton.disabled = value;
    typing.style.display = value ? "block" : "none";

    if (value) {
        chat.scrollTop = chat.scrollHeight;
    }
}

async function sendMessage() {

    if (busy) {
        return;
    }

    let text = userText.value.trim();
    const photo = pendingPhoto;

    if (text === "" && !photo) {
        return;
    }

    if (text === "" && photo) {
        text = "Реши задачу с фото. Объясни решение по шагам.";
    }

    addMessage(text, "user", photo);

    conversation.push({
        role: "user",
        content: text
    });

    userText.value = "";
    removePhoto();

    setBusy(true);

    try {

        const response = await fetch("/api/support", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                messages: conversation,
                image: photo
            })
        });

        let data = {};

        try {
            data = await response.json();
        } catch (e) {
            // сервер вернул не JSON
        }

        if (!response.ok) {
            throw new Error(data.error || "Ошибка сервера");
        }

        lastAnswer = data.answer;

        addMessage(data.answer, "friday");

        conversation.push({
            role: "assistant",
            content: data.answer
        });

    } catch (error) {

        console.error(error);

        // неудачное сообщение убираем из истории, чтобы не ломать диалог
        conversation.pop();

        addMessage(
            "Извини, сейчас я не смогла ответить. Проверь, запущен ли сервер, и попробуй ещё раз.",
            "friday"
        );

    } finally {

        setBusy(false);
    }
}

/* ENTER */

userText.addEventListener("keydown", function (event) {

    if (event.key === "Enter" && !event.shiftKey) {

        event.preventDefault();

        sendMessage();
    }
});

/* PHOTO */

function choosePhoto() {
    photoInput.click();
}

function removePhoto() {
    pendingPhoto = null;
    photoInput.value = "";
    photoPreviewImg.removeAttribute("src");
    photoPreview.hidden = true;
}

function loadAndResize(file) {

    return new Promise(function (resolve, reject) {

        const url = URL.createObjectURL(file);
        const img = new Image();

        img.onload = function () {

            let width = img.naturalWidth;
            let height = img.naturalHeight;

            const scale = Math.min(
                1,
                MAX_PHOTO_SIDE / Math.max(width, height)
            );

            width = Math.round(width * scale);
            height = Math.round(height *scale);

            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext("2d");

            // белый фон, чтобы прозрачные PNG не стали чёрными
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);

            URL.revokeObjectURL(url);

            resolve(canvas.toDataURL("image/jpeg", 0.85));
        };

        img.onerror = function () {
            URL.revokeObjectURL(url);
            reject(new Error("Не удалось открыть изображение"));
        };

        img.src = url;
    });
}

photoInput.addEventListener("change", async function () {

    const file = photoInput.files[0];

    if (!file) {
        return;
    }

    if (!file.type.startsWith("image/")) {
        alert("Выбери файл-изображение.");
        photoInput.value = "";
        return;
    }

    try {

        pendingPhoto = await loadAndResize(file);

        photoPreviewImg.src = pendingPhoto;
        photoPreview.hidden = false;

        userText.focus();

    } catch (error) {

        console.error(error);

        alert(
            "Не получилось открыть это фото. Попробуй сделать скриншот или другой формат (JPG или PNG)."
        );

        removePhoto();
    }
});

/* READ ANSWER */

function readLastAnswer() {

    if (!lastAnswer) {
        return;
    }

    if ("speechSynthesis" in window) {

        const speech = new SpeechSynthesisUtterance(lastAnswer);

        speech.lang = "ru-RU";
        speech.rate = 0.95;
        speech.pitch = 1;

        speechSynthesis.cancel();
        speechSynthesis.speak(speech);
    }
}

/* VOICE INPUT */

function startVoice() {

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {

        alert("Голосовой ввод не поддерживается этим браузером.");

        return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "ru-RU";
    recognition.interimResults = false;

    voiceButton.classList.add("active");

    recognition.onresult = function (event) {

        const text = event.results[0][0].transcript;

        userText.value = userText.value
            ? userText.value + " " + text
            : text;

        userText.focus();
    };

    recognition.onerror = function () {
        console.log("Голосовой ввод завершён с ошибкой.");
    };

    recognition.onend = function () {
        voiceButton.classList.remove("active");
    };

    recognition.start();
}

/* CLEAR */

function clearChat() {

    conversation = [];

    lastAnswer = "";

    if ("speechSynthesis" in window) {
        speechSynthesis.cancel();
    }

    removePhoto();

    chat.innerHTML = `
        <div class="message friday">

            <div class="message-name">
                Пятница
            </div>

            <div class="bubble">Чат очищен ❤️

Можешь начать новый разговор.</div>

        </div>
    `;
}
