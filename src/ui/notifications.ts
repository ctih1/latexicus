import { randomString } from "../settingsStore";
import { t } from "../localization";
import { logg } from "../loggy";

try {
    window;
    var isBrowser = true;
} catch (e) {
    var isBrowser = false;
}

export type NotificationType = "info" | "error" | "warn";

class NotificationBox {
    private static instance: NotificationBox;
    private notificationBox: HTMLDivElement;
    private notificationClear: HTMLButtonElement;
    private notifications: [HTMLElement, number][];

    constructor() {
        logg("info", "Creating notification box");
        this.notifications = [];

        this.notificationBox = document.createElement("div");
        this.notificationBox.id = "notif-box";
        this.notificationBox.style =
            "position: fixed; top: 0px; right: 0px; z-index: 69; padding: 4px; max-width: 480px; border-bottom-left-radius: 12px; filter: drop-shadow(0 0 0.75rem #00000050);";
        this.notificationBox.className = "bg-white";
        window.document.body.appendChild(this.notificationBox);

        this.notificationClear = document.createElement("button");
        this.notificationClear.style =
            "width: 168px; margin-left: auto; margin-right: 4px; margin-bottom: 12px";
        this.notificationClear.className =
            "key rounded-sm border border-blue text-xl transition-all duration-75 scale-100 active:scale-97 bg-red text-white border-none";
        this.notificationClear.onclick = _ => this.clear();
        t("notifications_clear_all").then(text => {
            this.notificationClear.innerHTML = text;
        });
        this.notificationBox.appendChild(this.notificationClear);
    }

    public static getInstance(): NotificationBox {
        if (NotificationBox.instance === undefined) {
            NotificationBox.instance = new NotificationBox();
        }

        return NotificationBox.instance;
    }

    public updateButtonVisibility() {
        logg("verbose", "Updating button visibility");
        if (this.notifications.length >= 1) {
            this.notificationClear.style.display = "block";
        } else {
            this.notificationClear.style.display = "none";
        }
    }

    public addNotification(notification: HTMLElement, timeoutMs: number) {
        logg(
            "info",
            `Adding new notification: ${notification.id} (${notification.innerText}), exp. ${timeoutMs}ms`
        );
        const timeout = setTimeout(() => {
            logg("info", `Notification ${notification.id} expired`);
            this.notifications = this.notifications.filter(el => el[0].id !== notification.id);
            notification.remove();
            this.updateButtonVisibility();
        }, timeoutMs) as unknown as number;

        this.notifications.push([notification, timeout]);
        this.notificationBox.append(notification);

        this.updateButtonVisibility();
    }

    public removeNotification(id: string) {
        logg("info", `Removing notification: ${id}`);
        logg("verbose", `Notifications: ${JSON.stringify(this.notifications, undefined, 2)}`);

        const [element, timeout] = this.notifications.filter(
            el => el[0].id === `notification-${id}`
        )[0];
        element.remove();
        clearTimeout(timeout);
    }

    public clear() {
        logg("info", "Clearing notifications");
        logg("verbose", `Notifications: ${JSON.stringify(this.notifications, undefined, 2)}`);

        for (const notification of this.notifications) {
            console.log(notification);
            notification[0].remove();
            clearTimeout(notification[1]);
        }
        this.notifications = [];

        this.updateButtonVisibility();
    }
}

export class Notification {
    private id: string;
    private text: string;
    private timeoutMs: number;
    private type: NotificationType;

    constructor(text: string, timeoutMs: number, type: "info" | "error" | "warn" = "info") {
        this.text = text;
        this.timeoutMs = timeoutMs;
        this.type = type;

        this.id = randomString(8);
    }

    private createNotificationElement(): HTMLElement | undefined {
        if (!isBrowser) return;

        const notificationBox = NotificationBox.getInstance();

        const notificationElement = document.createElement("div");
        notificationElement.style = "display: flex; align-items: center;";

        const logElement: HTMLParagraphElement = document.createElement("p");
        logElement.className = "text-xl";
        logElement.classList.add("notification-element");
        logElement.style = "max-with: 90ch";

        const removeButton = document.createElement("button");
        removeButton.style =
            "border-radius: 8px; align-items: center; margin-left: 8px; background-color: rgb(239, 239, 239); width: 24px; height: 14px; padding-bottom: 30px;";
        removeButton.innerText = "x";

        logElement.innerText = this.text;

        if (this.type === "error") {
            logElement.innerText = "❌:" + this.text;
            logElement.style.color = "#fc2828";
        }
        if (this.type === "warn") {
            logElement.innerText = "⚠︎:" + this.text;
            logElement.style.color = "#e9a920";
        }
        if (this.type === "info") {
            logElement.innerText = "ⓘ:" + this.text;
        }

        notificationElement.id = `notification-${this.id}`;
        notificationElement.append(logElement);
        notificationElement.append(removeButton);

        notificationBox.addNotification(notificationElement, this.timeoutMs);
        removeButton.onclick = () => {
            notificationBox.removeNotification(this.id);
        };
    }

    public show(): Notification {
        this.createNotificationElement();
        return this;
    }

    public destroy(): void {
        NotificationBox.getInstance().removeNotification(this.id);
    }
}
