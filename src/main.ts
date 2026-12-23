import "./styles.css";
import { createInitialState } from "./sim/initialState";
import { renderInitialScreen } from "./ui/renderInitialScreen";

const root = document.querySelector<HTMLDivElement>("#root");

if (!root) {
  throw new Error('Required root element "#root" was not found.');
}

root.innerHTML = renderInitialScreen(createInitialState(1));
