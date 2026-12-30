import type { Dashboard } from "@/lib/dashboard";

export function awards(data: Dashboard) {
  const skills = Object.values(data.skills);
  return [
    {
      id: "sprout",
      title: "Sprout",
      goal: "Finish a lesson",
      earned: data.attempts > 0,
    },
    {
      id: "daisy",
      title: "Daisy",
      goal: "Reach proficiency on a key",
      earned: skills.some((k) => k.best !== "learning"),
    },
    {
      id: "poppy",
      title: "Poppy",
      goal: "Master a key",
      earned: skills.some((k) => k.best === "mastered"),
    },
    {
      id: "aster",
      title: "Aster",
      goal: "Master five keys",
      earned: skills.filter((k) => k.best === "mastered").length >= 5,
    },
  ];
}
function Flower({ id }: { id: string }) {
  const petals = id === "aster" ? 10 : id === "poppy" ? 5 : 7;
  return (
    <svg aria-hidden="true" width="60" height="68" viewBox="0 0 60 68">
      <path
        d="M30 61 Q35 47 30 24"
        fill="none"
        stroke="#31794e"
        strokeWidth="4"
      />
      <path d="M31 55Q12 56 8 39Q28 38 31 55" fill="#68a63e" />
      <path d="M31 49Q36 33 54 36Q49 51 31 49" fill="#398859" />
      {id !== "sprout" ? (
        <>
          {Array.from({ length: petals }, (_, i) => (
            <ellipse
              key={i}
              cx="30"
              cy="13"
              rx={id === "poppy" ? 10 : 6}
              ry="12"
              transform={"rotate(" + (360 * i) / petals + " 30 24)"}
              fill={
                id === "aster"
                  ? "#9583d9"
                  : id === "poppy"
                    ? "#f87c55"
                    : "#fffef6"
              }
              stroke="#63381026"
            />
          ))}
          <circle
            cx="30"
            cy="24"
            r="9"
            fill="#ffba36"
            stroke="#db8a23"
            strokeWidth="2"
          />
        </>
      ) : (
        <path
          d="M30 36Q10 33 9 16Q26 16 30 30Q34 10 51 10Q51 32 30 36"
          fill="#80bc43"
        />
      )}
      <ellipse cx="30" cy="62" rx="19" ry="4" fill="#875331" />
    </svg>
  );
}
export function GardenAwards({ data }: { data: Dashboard }) {
  const list = awards(data);
  return (
    <section className="award-bed">
      <h2>My garden</h2>
      <p>Keep each plant once you earn it. Your best key levels count.</p>
      <ul>
        {list.map((a) => (
          <li key={a.id} data-earned={a.earned}>
            <Flower id={a.id} />
            <strong>{a.title}</strong>
            <span>{a.earned ? "✓ Earned" : "To grow"}</span>
            <small>{a.goal}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}
