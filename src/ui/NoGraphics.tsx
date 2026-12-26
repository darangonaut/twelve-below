import { t } from './lang';

export function NoGraphics() {
  return (
    <main className="start broken">
      <div className="pitch">
        <h1>Twelve Below</h1>
        <p className="lead">{t`Prehliadač nevie zobraziť 3D grafiku.`}</p>
        <p>
          {t`Hra potrebuje WebGL 2 a ten je vypnutý alebo ho tento prehliadač nepodporuje. Zapni v jeho nastaveniach hardvérovú akceleráciu a reštartuj ho. Ak to nepomôže, aktualizuj ho alebo skús iný.`}
        </p>
        <div className="go">
          <button type="button" className="main" onClick={() => location.reload()}>
            {t`Skúsiť znova`}
          </button>
        </div>
      </div>
    </main>
  );
}
