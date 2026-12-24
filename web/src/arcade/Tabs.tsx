// The bar along the bottom of the main pages.
import * as m from "../model";
import { harvestDue } from "./Shop";
import { giftNow, waiting } from "./rewards";
import { Icon } from "../parts";

const tabs = [
  ["home", "Games", "M4 11.5L12 4.5L20 11.5M6.5 10V19.5H17.5V10M10.5 19.5V14.5H13.5V19.5"], ["shop", "Store", "M5 9.5H19L18 20H6ZM8.5 9.5V8A3.5 3.5 0 0 1 15.5 8V9.5"],
  ["cave", "Cave", "M3.5 19.5C4 9.5 7.5 4.5 12 4.5C16.5 4.5 20 9.5 20.5 19.5ZM9.5 19.5L10.5 13L12 10.5L13.5 13L14.5 19.5"], ["gems", "Gems", "M7.5 5H16.5L20.5 10L12 20L3.5 10ZM3.5 10H20.5"], ["records", "Records", "M7.5 4.5H16.5V10A4.5 4.5 0 0 1 7.5 10ZM7.5 6H4.5C4.5 9 6 10.5 7.8 10.8M16.5 6H19.5C19.5 9 18 10.5 16.2 10.8M12 14.5V18M8.5 19.5H15.5"],
] as const;
export function Tabs() {
  const now = m.screen.value, dot = (s: string) => (s === "shop" ? !giftNow().taken : s === "cave" ? harvestDue() > 0 : s === "home" ? waiting() > 0 && now !== "home" : false);
  return <nav class="tabs" aria-label="Main pages">{tabs.map(([s, name, d]) => <button key={s} aria-current={now === s ? "page" : undefined} class={now === s ? "on" : ""} onClick={() => { if (now === s) scrollTo({ top: 0, behavior: "smooth" }); else m.open(s as Parameters<typeof m.open>[0]); }}><Icon d={d} />{name}{dot(s) && <i class="ping" />}</button>)}</nav>;
}
