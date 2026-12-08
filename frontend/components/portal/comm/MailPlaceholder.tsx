import CommIcon from "./CommIcons";
import h from "./hub.module.css";

const FOLDERS = ["Posteingang", "Gesendet", "Entwürfe", "Markiert", "Papierkorb"];
const PLANNED = ["Postfach verbinden", "Posteingang und Ordner", "Mails verfassen und beantworten", "Anhänge und Vorlagen", "Verknüpfung mit Projekten und Aufgaben"];

export default function MailPlaceholder() {
  return (
    <div className={h.mailPage}>
      <div className={h.mailApp}>
        <aside className={h.mailFolders} aria-hidden="true">
          <button type="button" className={h.mailCompose} disabled>
            Neue Mail
          </button>
          {FOLDERS.map((f, i) => (
            <span key={f} data-active={i === 0 ? "true" : "false"}>
              {f}
            </span>
          ))}
        </aside>
        <section className={h.mailList} aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={h.skeletonRow}>
              <i />
              <span>
                <b />
                <b />
              </span>
            </div>
          ))}
        </section>
        <section className={h.mailSoon}>
          <span className={h.soonIcon}>
            <CommIcon name="mail" />
          </span>
          <h2>E-Mail folgt</h2>
          <p>Hier wird bald das gemeinsame Postfach des Teams angezeigt. Nachrichten im Team laufen schon über den Reiter «Nachrichten».</p>
          <ul>
            {PLANNED.map((x) => (
              <li key={x}>
                <CommIcon name="check" />
                {x}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
