import { useEffect, useState } from "react";
import { useText } from "../env";
import { errorText } from "../api/client";
import { Rosette } from "../scene/Poster";
import { Icon } from "../ui/Icon";
import { Notice } from "../ui/Notice";
import { EXAMPLES } from "./labels";
import { IMAGE_TYPES, MAX_CHARS, type Check, type Mode } from "./useCheck";

/** 123456 as India writes it: 1,23,456. By hand, because the browser's own version takes a moment to load. */
const num = (n: number) => String(n).replace(/(\d)(?=(\d\d)*\d{3}$)/g, "$1,");

function TextField({ c }: { c: Check }) {
  const { S } = useText();
  return (
    <div className="field">
      <label htmlFor="tip-text" className="label">{S.textLabel}</label>
      <div className={`field-box ${c.tooLong || (c.nudge && c.empty) ? "bad" : ""}`}>
        <textarea id="tip-text" className="textarea" value={c.text} readOnly={!!c.running} placeholder={S.textareaPlaceholder}
          aria-invalid={c.tooLong || (c.nudge && c.empty)} aria-describedby="tip-count tip-problem" data-lenis-prevent
          onChange={(e) => c.setText(e.target.value)}
          onPaste={(e) => { const f = e.clipboardData.files[0]; if (f && !e.clipboardData.getData("text")) { e.preventDefault(); c.setMode("image"); c.pickFile(f); } }} />
        <div className="field-tools">
          {c.text
            ? <button type="button" className="btn btn-text" onClick={c.clear} disabled={!!c.running}><Icon name="erase" />{S.clearBtn}</button>
            : <button type="button" className="btn btn-text" onClick={() => void c.pasteText()}><Icon name="clipboard" />{S.pasteBtn}</button>}
          <span id="tip-count" className={`counter tnum ${c.tooLong ? "over" : ""}`}>{num(c.text.length)} / {num(MAX_CHARS)}</span>
        </div>
      </div>
    </div>
  );
}

function ImageField({ c }: { c: Check }) {
  const { S } = useText();
  const [drag, setDrag] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!c.file) { setPreview(null); return; }
    const url = URL.createObjectURL(c.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [c.file]);
  return (
    <div className="field">
      <div className={`drop ${drag ? "drag" : ""} ${c.fileError || (c.nudge && c.empty) ? "bad" : ""} ${c.file ? "has-file" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); c.pickFile(e.dataTransfer.files[0]); }}>
        {c.file && preview && <img src={preview} alt={S.screenshotAlt} />}
        <label htmlFor="tip-file" className="drop-label">
          <input id="tip-file" type="file" accept={IMAGE_TYPES.join(",")} aria-describedby="tip-problem" disabled={!!c.running}
            onChange={(e) => { c.pickFile(e.target.files?.[0]); e.target.value = ""; /* so the same file can be chosen again */ }} />
          {c.file
            ? <><strong className="file-name">{c.file.name}</strong><span className="btn as-btn">{S.screenshotChange}</span></>
            : <><Icon name="image" size={32} /><strong>{S.chooseScreenshot}</strong><span className="small muted">{S.screenshotHint}<span className="mouse-only"> {S.dropHint}</span></span></>}
        </label>
        {c.file && <button type="button" className="btn btn-text" onClick={c.removeFile} disabled={!!c.running}><Icon name="trash" />{S.screenshotRemove}</button>}
      </div>
      <p className="small muted">{S.screenshotPrivacy} <a href="/privacy" data-link>{S.privacyLink}</a></p>
    </div>
  );
}

/** This server can't read pictures, but nearly every phone can: show how. */
function ImageOff({ c }: { c: Check }) {
  const { S } = useText();
  return (
    <div className="image-off">
      <p className="image-off-title">{S.offTitle}</p>
      <p>{S.offLead}</p>
      <dl><div><dt>Android</dt><dd>{S.offAndroid}</dd></div><div><dt>iPhone</dt><dd>{S.offIphone}</dd></div></dl>
      <button type="button" className="btn btn-primary btn-block" onClick={c.toText}>{S.pasteInsteadBtn}</button>
    </div>
  );
}

function Problem({ c, online }: { c: Check; online: boolean }) {
  const { S } = useText();
  if (!online) return <Notice tone="amber" icon="offline" live title={S.offlineTitle}>{S.offlineBody}{c.empty ? "" : ` ${S.stillHere}`}</Notice>;
  const e = c.error;
  if (!e) return null;
  const { title, body } = errorText(e, S);
  if (e.status === 429) return (
    <Notice tone="amber" live title={title}>
      {/* Read out once when it appears and once when the wait is over, not every second. */}
      {c.retryLeft > 0 ? <><span className="sr-only">{body}</span><span aria-hidden="true" className="tnum">{S.retryIn(c.retryLeft)}</span></> : S.retryNow}{" "}{S.stillHere}
    </Notice>
  );
  const pasteInstead = e.code === "image_reading_unavailable" || e.status === 415;
  const retry = !pasteInstead && ![400, 413, 422].includes(e.status);
  return (
    <Notice tone="coral" live title={title} actions={pasteInstead ? <button type="button" className="btn" onClick={c.toText}>{S.pasteInsteadBtn}</button>
      : retry ? <button type="button" className="btn" onClick={c.submit}>{S.retryBtn}</button> : undefined}>
      <p>{body}{c.mode === "text" && retry ? ` ${S.stillHere}` : ""}</p>
      {e.requestId && e.status >= 500 && <p className="small tnum">{S.reference}: {e.requestId}</p>}
    </Notice>
  );
}

function Form({ c, online, imagesOff }: { c: Check; online: boolean; imagesOff: boolean }) {
  const { S } = useText();
  const modes: [Mode, string][] = [["text", S.modeText], ["image", S.modeImage]];
  const sending = c.running === "form";
  const sent = c.upload !== null && c.upload < 1 ? Math.round(c.upload * 100) : null; // % of the screenshot
  const off = !!c.running || c.retryLeft > 0 || c.tooLong || !online;
  const onArrow = (e: React.KeyboardEvent) => {
    if (!e.key.startsWith("Arrow") || c.running) return;
    e.preventDefault();
    const next = c.mode === "text" ? "image" : "text";
    c.setMode(next);
    document.querySelector<HTMLElement>(`[data-mode="${next}"]`)?.focus();
  };
  return (
    <form className={`dock glass ${c.running ? "is-checking" : ""}`} data-testid="input-panel" noValidate aria-labelledby="checker-title"
      onSubmit={(e) => { e.preventDefault(); if (!off) c.submit(); else if (c.tooLong) document.getElementById("tip-text")?.focus(); }}>
      <div className={`mode-switch on-${c.mode}`} role="radiogroup" aria-label={S.modeGroup} onKeyDown={onArrow}>
        {modes.map(([m, label]) => (
          <button key={m} type="button" role="radio" data-mode={m} aria-checked={c.mode === m} tabIndex={c.mode === m ? 0 : -1} disabled={!!c.running} onClick={() => c.setMode(m)}>{label}</button>
        ))}
      </div>

      {c.mode === "image" && imagesOff ? <ImageOff c={c} /> : <>
        {c.mode === "text" ? <TextField c={c} /> : <ImageField c={c} />}

        <div id="tip-problem" aria-live="polite">
          {c.tooLong && <Notice tone="coral" title={S.tooLongTitle}>{S.tooLongBody}</Notice>}
          {c.nudge && c.empty && <Notice tone="coral" title={c.mode === "text" ? S.emptyText : S.emptyImage} />}
          {c.fileError && <Notice tone="coral" title={S.badFileTitle}>{c.fileError === "type" ? S.badFileType : S.badFileSize}</Notice>}
          {c.paste && <Notice tone="amber" title={c.paste === "denied" ? S.pasteDeniedTitle : S.pasteEmptyTitle}>{c.paste === "denied" ? S.pasteDeniedBody : S.pasteEmptyBody}</Notice>}
        </div>

        <label className="check consent">
          <input type="checkbox" checked={c.consent} onChange={(e) => c.setConsent(e.target.checked)} disabled={!!c.running} />
          <span>{S.consentLabel} <a href="/privacy" data-link>{S.privacyLink}</a></span>
        </label>

        <div>
          <button type="submit" className="btn btn-primary btn-block" aria-disabled={off} aria-describedby="submit-reason">{c.running ? S.submitBusy : S.submitIdle}</button>
          {c.running && (
            <div className={`progress ${sent === null ? "indeterminate" : ""}`} role="progressbar" aria-label={S.progressAria} aria-valuenow={sent ?? undefined} aria-valuemin={0} aria-valuemax={100}>
              <span style={sent === null ? undefined : { transform: `scaleX(${sent / 100})` }} />
            </div>
          )}
          <p id="submit-reason" className="small muted hint">
            {c.running ? (sent !== null ? `${S.uploadLine}: ${sent}%` : c.slow ? S.slowLine : S.checkingLine)
              : c.tooLong ? S.tooLongHint : S.submitHint}
          </p>
          {c.running && (c.slow || sending && c.mode === "image") && <button type="button" className="btn btn-text btn-block" onClick={c.cancel}>{S.cancelBtn}</button>}
        </div>
      </>}

      <Problem c={c} online={online} />
    </form>
  );
}

export function Checker({ c, online, imagesOff }: { c: Check; online: boolean; imagesOff: boolean }) {
  const { lang, S, L } = useText();
  return (
    <section id="checker" className="section wrap" aria-labelledby="checker-title">
      <div className="checker">
        <Rosette className="watermark" />
        <div className="checker-head"><h2 id="checker-title">{L.checkerTitle}</h2><p className="section-lead">{L.checkerLead}</p></div>
        <Form c={c} online={online} imagesOff={imagesOff} />
        <div className="examples">
          <h3>{L.examplesTitle}</h3>
          {EXAMPLES.map((ex) => (
            <button key={ex.id} type="button" className={`bubble tilt tone-${ex.id} ${c.running === ex.id ? "is-checking" : ""}`} data-tilt="4" onClick={() => c.runExample(ex.text, ex.id)} disabled={!!c.running}>
              <span className="sr-only">{ex.label[lang]}. </span>
              <q>{ex.text.replace(/(\d{5}) (\d{5})/, "$1\u00a0$2")}</q>
              <span className="bubble-note"><Icon name={ex.id} size={18} />{c.running === ex.id ? S.submitBusy : ex.expected[lang]}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
