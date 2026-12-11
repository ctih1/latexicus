import { parseEntireCalculation } from "./converter";
import { addLatexicusIndicator, showNotification } from "./ui";

import { t } from "./localization";

if (window) {
    (async () => {
        const settings = await browser.storage.sync.get([
            "hide-loaded"
        ]);
        if(!settings["hide-loaded"]) {
            showNotification(await t("notification_loaded"), 3000);
        }
        addLatexicusIndicator();
        addEventListener("paste", async e => {
            if (!e.clipboardData) {
                return;
            }

            let text = e.clipboardData.getData("text").replaceAll(" ", "");

            try {
                const date = new Date();
                if(date.getDate() === 14 && (date.getMonth()+1)===2) {
                    showNotification(await t("valentines_notif"), 2000);
                }
                document.getElementById("report-section")!.style.display = "none";

                e.preventDefault();

                const settings = await browser.storage.sync.get([
                    "always-convert",
                    "b-tools",
                    "remove-characters",
                    "equals-strategy"
                ]);
                if (!text.includes("\\") && !settings["always-convert"]) {
                    document.execCommand("insertText", false, text);
                    return;
                }

                const shouldRemoveCharacters: boolean | undefined = settings["remove-characters"] as
                    | boolean
                    | undefined;

                const equalsSplitStrat = settings["equals-strategy"] as string | undefined;

                if (text.includes("=")) {
                    const parts = text.split("=", 2);
                    console.log(parts);
                    if (equalsSplitStrat === "left") {
                        text = parts[0];
                    }
                    if (equalsSplitStrat === "right") {
                        text = parts[parts.length-1];
                    }
                    if (equalsSplitStrat === "longer") {
                        let targetPart = parts[0];
                        for(const part of parts) {
                            if(part.length > targetPart.length) {
                                targetPart = part;
                            }
                        }
                        text = targetPart;
                    }
                }

                const convertedText = await parseEntireCalculation(text, {
                    stripLetters: shouldRemoveCharacters || false,
                    allowBSectionTools: (settings["b-tools"] as boolean | undefined) || false
                });
                const mathInput = document.getElementsByTagName("input")[0];
                mathInput.focus();

                document.execCommand("insertText", false, convertedText);

                document.body.dataset.latexicusInput = text;
                document.body.dataset.latexicusOutput = convertedText;

                setTimeout(() => {
                    document.getElementById("report-section")!.style.display = "flex";
                }, 250);

                if (/(sin|cos|tan)[0-9]+/.test(text) && false) {
                    showNotification(await t("notification_sincos_error"), 15000, "error");
                } else {
                    showNotification(await t("notification_converted"), 4000);
                }
            }
            catch(exception) {
                console.log("Handling exception!!");
                showNotification(exception as string, 15000, "error");
                document.body.dataset.latexicusInput = text || "";
                document.body.dataset.latexicusOutput = exception as string;
                setTimeout(() => {
                    document.getElementById("report-section")!.style.display = "flex";
                }, 250);
            }
        });
    })();
}
