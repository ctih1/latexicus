import { t } from "../localization";
import { logg } from "../loggy";
import Settings, { randomString, VERSION } from "../settingsStore";
import { Notification } from "./notifications";

try {
    window;
    var isBrowser = true;
} catch (e) {
    var isBrowser = false;
}

async function submitAndSaveReport(currentLatex: string, output: string): Promise<boolean> {
    const settings = await Settings.getInstance();

    logg("fetch", "Sending report...");

    const res = await fetch("https://ctih1.fi/api/latexicus", {
        method: "POST",
        body: JSON.stringify({
            latexText: currentLatex,
            outputText: output,
            latexicusVersion: VERSION,
            installId: await settings.getSetting("_installId")
        }),
        headers: {
            "Content-Type": "application/json"
        }
    });

    logg("fetch", `Report finished: ${res.status}`);

    if (!res.ok) return false;

    const jason = await res.json();
    if (!jason.ok) return false;

    settings.addBugReport({
        caseId: jason.id,
        inputText: currentLatex,
        outputText: output,
        versionSubmitted: VERSION
    });

    return true;
}

if (isBrowser) {
    (async () => {
        const settings = await Settings.getInstance();

        if (await settings.getSetting("hide-error-prompt")) {
            return;
        }

        logg("info", "Creating report section");
        document.body.style = "position: relative";
        var reportSection: HTMLDivElement = document.createElement("div");
        reportSection.id = "report-section";
        reportSection.style =
            "position: absolute; bottom: 24px; right: 24px; display: none; flex-direction: column; font-size: 0.8rem;";

        reportSection.innerHTML = `
<p style="text-align: center">
    ${await t("noticed_error_label")}
</p>
<button 
    id="report-submit"
    class="key transition-all bg-blue-light border-blue-border text-black" style="height: 40px; border-radius: var(--radius-sm); padding: 8px" 
    id="report"
>${await t("send_error_button")}</button>
<p 
    class="text-neutral-400"
    style="font-size: 0.7rem;"
>${await t("send_error_button_clarification")}</p>
        `;

        document.getElementById("root")!.appendChild(reportSection);

        reportSection.addEventListener("click", async _ => {
            reportSection.innerText = await t("send_error_button_loading");
            reportSection.setAttribute("disabled", "true");
            const status = await submitAndSaveReport(
                document.body.dataset.latexicusInput!,
                document.body.dataset.latexicusOutput!
            );
            if (status) {
                new Notification(await t("send_error_request_sent"), 6000).show();
                document.getElementById("report-section")!.style.display = "none";
            } else {
                new Notification(await t("send_error_request_fail"), 12000, "error").show();
            }
            reportSection.removeAttribute("disabled");
            reportSection.innerText = await t("send_error_button");
        });
    })();
}

export function addLatexicusIndicators(addDot: boolean) {
    if (addDot) {
        (async () => {
            const indicator: HTMLSpanElement = document.createElement("span");
            indicator.style =
                "position: fixed; top: 4px; left: 4px; z-index: 70; border-radius: 100%; width: 8px; height: 8px; background-color: #47DB32;";
            document.body.appendChild(indicator);
        })();
    }

    const abicusText = document.querySelectorAll<HTMLDivElement>(
        "#root > main > div:nth-child(2) > div > div"
    )[0];
    if (!abicusText) {
        console.warn("Could not find abicus text");
        return;
    }

    abicusText.style = "text-align: center";
    abicusText.innerHTML += `<br>Latexicus v${VERSION}`;
}

export function showReportButton() {}
