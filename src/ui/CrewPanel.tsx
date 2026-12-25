import { DUTIES, type CrewMember, type Duty, type GameState } from '@/engine';
import { execute } from './game';
import { DUTY_NAMES, ROLE_HELP, ROLE_NAMES, TASK_NAMES, memberName, num } from './texts';

const STATS = [
  ['health', 'Zdravie'],
  ['energy', 'Energia'],
  ['warmth', 'Teplo'],
  ['morale', 'Morálka'],
  ['nourishment', 'Nasýtenie'],
  ['hydration', 'Hydratácia'],
] as const;

function Member({ member }: { member: CrewMember }) {
  if (!member.alive)
    return (
      <section className="card dead">
        <h3>{memberName(member.id)}</h3>
        <p>{ROLE_NAMES[member.role]}, zomrel počas výpravy</p>
      </section>
    );
  return (
    <section className="card">
      <h3>
        {memberName(member.id)}
        <small>
          {ROLE_NAMES[member.role]}, {TASK_NAMES[member.task]}
        </small>
      </h3>
      <div className="stats">
        {STATS.map(([key, label]) => (
          <div key={key} className="gauge">
            <span>{label}</span>
            <meter min={0} max={100} low={30} high={55} optimum={100} value={member[key]} />
            <b>{num(member[key])}</b>
          </div>
        ))}
      </div>
      <label className="field">
        Keď netreba riešiť nič súrne
        <select
          value={member.duty}
          onChange={(event) =>
            execute({ type: 'SET_DUTY', memberId: member.id, duty: event.target.value as Duty })
          }
        >
          {DUTIES.map((duty) => (
            <option key={duty} value={duty}>
              {DUTY_NAMES[duty]}
            </option>
          ))}
        </select>
      </label>
      <p>{ROLE_HELP[member.role]}</p>
    </section>
  );
}

export function CrewPanel({ state }: { state: Readonly<GameState> }) {
  return state.crew.map((member) => <Member key={member.id} member={member} />);
}
