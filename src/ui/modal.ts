export interface ModalButton {
    text: string;
    style: "primary" | "danger" | "danger-text";
    callback: () => void;
}

const PRIMARY_STYLING = "background-color: var(--blue-800); color: white;";
const DANGER_STYLING = "background-color: var(--red-800); color: white";
const DANGER_TEXT_STYLING = "color: var(--red-800); border: 2px solid var(--red-800)";

export class Modal {
    private static instance: Modal;
    private backgroundElement: HTMLDivElement;
    private element: HTMLDivElement;
    private headerElement: HTMLHeadingElement;
    private descriptionElement: HTMLParagraphElement;
    private buttonRow: HTMLDivElement;

    constructor() {
        this.backgroundElement = document.createElement("div");
        this.backgroundElement.style =
            "background: rgba(0,0,0, 0.6); position: fixed; z-index: 100; display: none; width: 100%; height: 100%; min-width: 100vw; min-height: 100dvh;";

        this.element = document.createElement("div");
        this.element.style =
            "min-height: 50vh; max-width: 700px; width: 95%; background-color: white; position: relative; margin: auto; border-radius: 12px; padding: 1em;";

        this.headerElement = document.createElement("h2");
        this.headerElement.style =
            "font-size: 2.3rem; font-weight: 700; margin-top: 0px; line-height: 2.3rem; margin-bottom: 20px;";
        this.descriptionElement = document.createElement("p");
        this.descriptionElement.style = "font-size: 1.25rem;";

        this.buttonRow = document.createElement("div");
        this.buttonRow.style =
            "display: flex; align-items: center; margin-top: auto; margin-bottom: 0px; padding-top: 2em; column-gap: 8px;";

        this.element.append(this.headerElement);
        this.element.append(this.descriptionElement);
        this.element.append(this.buttonRow);

        this.backgroundElement.append(this.element);
        document.body.appendChild(this.backgroundElement);
    }

    public static getInstance(): Modal {
        if (!Modal.instance) {
            Modal.instance = new Modal();
        }
        return Modal.instance;
    }

    public show(header: string, description: string, buttons: ModalButton[]): Modal {
        this.backgroundElement.style.display = "flex";
        this.headerElement.innerText = header;
        this.descriptionElement.innerHTML = description;

        this.buttonRow.innerHTML = "";

        for (const button of buttons) {
            const buttonElement = document.createElement("button");
            buttonElement.innerText = button.text;

            let styling =
                "border-radius: var(--radius-sm); cursor: pointer; padding: 0.25em; padding-left: 0.75em; padding-right: 0.75em; font-size: 1.25rem;";
            switch (button.style) {
                case "danger": {
                    styling += ";" + DANGER_STYLING;
                    break;
                }
                case "danger-text": {
                    styling += ";" + DANGER_TEXT_STYLING;
                    break;
                }
                case "primary": {
                    styling += ";" + PRIMARY_STYLING;
                    break;
                }
            }
            buttonElement.onclick = button.callback;
            buttonElement.style = styling;
            this.buttonRow.append(buttonElement);
        }

        return this;
    }

    public hide(): Modal {
        this.backgroundElement.style.display = "none";
        return this;
    }
}
