// Draws the case board and wires the page's own buttons. The page works without the
// assistant: the files and the accusation are buttons here, and they call the same
// TableGame methods as the assistant's site actions.
import { App } from "./table-game.js";
import { GUEST_SITE } from "./config.js";
import { portrait } from "./portraits.js";

const $ = (selector) => document.querySelector(selector);

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") {
      node.className = value;
    } else if (key === "html") {
      node.innerHTML = value;
    } else if (key.startsWith("on")) {
      node.addEventListener(key.slice(2), value);
    } else if (value !== null && value !== undefined && value !== false) {
      node.setAttribute(key, value === true ? "" : value);
    }
  }
  for (const child of children.flat()) {
    if (child !== null && child !== undefined && child !== false) {
      node.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
  }
  return node;
}

/** A small confirm dialog for the page's own buttons. Resolves true on confirm. */
function confirmBox({title, sentence, details = {}, confirm, decline}) {
  return new Promise((resolve) => {
    const list = el("dl", {}, Object.entries(details).flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)]));
    const dialog = el(
      "dialog",
      {class: "assistant-review"},
      el("h2", {tabindex: "-1", autofocus: true}, title),
      el("p", {}, sentence),
      Object.keys(details).length ? list : null,
      el("button", {value: "confirm", onclick: () => dialog.close("confirm")}, confirm),
      el("button", {class: "assistant-decline", onclick: () => dialog.close("decline")}, decline),
    );
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "confirm");
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** Put a question for a suspect in the chat box. */
function askInChat(name) {
  const input = document.querySelector("#ns-input");
  if (!input) {
    $("#assistant-status")?.scrollIntoView({behavior: "smooth", block: "center"});
    return;
  }
  input.value = `Ask ${name.split(" ")[0]}: `;
  input.focus();
  input.scrollIntoView({behavior: "smooth", block: "center"});
}

function renderCase(file) {
  $("#case-code").textContent = file.caseCode;
  $("#crime").textContent = file.crime;
  $("#facts").replaceChildren(...file.facts.map((f) => el("li", {}, f)));
}

function renderSuspects(file) {
  const cards = file.suspects.map((s) => {
    const away = Boolean(s.site);
    return el(
      "article",
      {class: `suspect${away ? " suspect--away" : ""}${file.verdict && file.verdict.culprit === s.name ? " suspect--culprit" : ""}`},
      el("div", {class: "suspect__portrait", html: portrait(s.id)}),
      el(
        "div",
        {class: "suspect__body"},
        el("h3", {}, s.name),
        el("p", {class: "suspect__role"}, s.role),
        el("dl", {class: "suspect__facts"},
          el("dt", {}, "Hoodie"), el("dd", {}, el("span", {class: `swatch swatch--${s.hoodie}`}), s.hoodie),
          el("dt", {}, "Card"), el("dd", {}, s.card),
          el("dt", {}, "Badge"), el("dd", {}, s.badge),
        ),
        away
          ? el("p", {class: "suspect__home"}, "Lives on ", el("a", {href: s.site, target: "_blank", rel: "noopener"}, `her own site ↗`), el("br"), el("small", {}, new URL(s.site).host))
          : el("p", {class: "suspect__home"}, "Lives at this table"),
        el("button", {class: "btn btn--ghost", type: "button", onclick: () => askInChat(s.name), disabled: file.status !== "open"}, `Question ${s.name.split(" ")[0]}`),
      ),
    );
  });
  $("#suspect-grid").replaceChildren(...cards);
}

function rowsTable(rows) {
  if (!rows.length) {
    return el("p", {class: "muted"}, "No entries.");
  }
  const cols = Object.keys(rows[0]);
  const label = {time: "Time", paidBy: "Paid by", items: "Items", item: "Item", badge: "Badge", direction: "Direction", seat: "Seat", name: "Name", checkIn: "In", checkOut: "Out", event: "Event", by: "By", note: "Note"};
  return el(
    "table",
    {class: "log"},
    el("thead", {}, el("tr", {}, cols.map((c) => el("th", {}, label[c] || c)))),
    el("tbody", {}, rows.map((r) => el("tr", {}, cols.map((c) => el("td", {}, r[c]))))),
  );
}

async function openFromBoard(id, title) {
  const check = App.page.checkEvidence(id);
  if (!check.ok) {
    flash(check.reason);
    return;
  }
  if (!check.alreadyOpen) {
    const ok = await confirmBox({
      title: `Open the ${title.toLowerCase()}?`,
      sentence: "Each case lets you open only two sealed files. This spends one.",
      details: {"Files left after this": String(check.drawsLeftAfter)},
      confirm: "Open this file",
      decline: "Keep it sealed",
    });
    if (!ok) {
      return;
    }
  }
  const result = App.page.openEvidence(id);
  if (!result.ok) {
    flash(result.reason);
  }
}

function renderEvidence(file) {
  $("#draws").textContent = `${file.drawsLeft} of 2 left`;
  const opened = new Map(file.openedEvidence.map((e) => [e.id, e]));
  const items = file.evidence.map((e) => {
    const open = opened.get(e.id);
    return el(
      "article",
      {class: `file${open ? " file--open" : ""}`},
      el("header", {class: "file__head"},
        el("h3", {}, e.title),
        open ? el("span", {class: "tag"}, "Opened") : el("span", {class: "tag tag--sealed"}, "Sealed"),
      ),
      el("p", {class: "file__blurb"}, e.blurb),
      open
        ? rowsTable(open.rows)
        : el("button", {class: "btn", type: "button", disabled: file.drawsLeft <= 0 || file.status !== "open", onclick: () => openFromBoard(e.id, e.title)}, "Break the seal"),
    );
  });
  $("#evidence-grid").replaceChildren(...items);
}

async function accuseFromBoard() {
  const id = $("#accuse-select").value;
  const check = App.page.checkAccusation(id);
  if (!check.ok) {
    flash(check.reason);
    return;
  }
  const ok = await confirmBox({
    title: `Accuse ${check.name}?`,
    sentence: "This is final. The table's code checks your accusation and closes the case.",
    details: {"Files you opened": check.opened.join(", ") || "none"},
    confirm: `Accuse ${check.name.split(" ")[0]}`,
    decline: "Not yet",
  });
  if (ok) {
    App.page.accuse(id);
  }
}

function renderAccuse(file) {
  const select = $("#accuse-select");
  if (!select.options.length) {
    for (const s of file.suspects) {
      select.append(el("option", {value: s.id}, s.name));
    }
  }
  const closed = file.status !== "open";
  select.disabled = closed;
  $("#accuse-button").disabled = closed;
  const box = $("#verdict");
  if (!file.verdict) {
    box.hidden = true;
    box.replaceChildren();
    return;
  }
  const v = file.verdict;
  box.hidden = false;
  box.className = `verdict verdict--${v.correct ? "win" : "lose"}`;
  box.replaceChildren(
    el("p", {class: "verdict__stamp"}, v.correct ? "Case closed" : "Wrong person"),
    el("h3", {}, v.correct ? `${v.culprit} did it.` : `You accused ${v.accused}. It was ${v.culprit}.`),
    el("p", {}, v.brokenAlibi),
    el("p", {}, v.sighting),
    el("ul", {}, v.truth.map((t) => el("li", {}, t))),
    el("button", {class: "btn", type: "button", onclick: () => App.page.newCase()}, "Next case"),
  );
}

let flashTimer = null;
function flash(text) {
  const box = $("#flash");
  box.textContent = text;
  box.hidden = false;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    box.hidden = true;
  }, 5000);
}

function render() {
  const file = App.page.getCaseFile();
  renderCase(file);
  renderSuspects(file);
  renderEvidence(file);
  renderAccuse(file);
  document.body.dataset.status = file.status;
}

function wire() {
  $("#new-case").addEventListener("click", () => App.page.newCase());
  $("#replay-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const result = App.page.newCase($("#replay-code").value);
    if (!result.ok) {
      flash(result.reason);
    } else {
      $("#replay-code").value = "";
    }
  });
  $("#accuse-button").addEventListener("click", accuseFromBoard);
  $("#guest-link").href = GUEST_SITE;
  $("#guest-link").textContent = new URL(GUEST_SITE).host;
  App.page.onChange(render);
  render();
}

wire();
