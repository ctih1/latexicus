browser.runtime.onMessage.addListener(message => {
    if (message.action === "popup") {
        chrome.action.openPopup();
    }
});
