import { portrait } from "./portraits.js";

// Where the table lives. set_urls.mjs changes it.
export const TABLE_SITE = "https://yumin-beep.github.io/standoff-open-table/";

document.querySelector("#portrait").innerHTML = portrait("mika");
document.querySelector("#table-link").href = TABLE_SITE;
document.querySelector("#network-url").textContent = new URL("mika_sato", location.href).href;
