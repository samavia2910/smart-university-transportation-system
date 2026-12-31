const WHO = [
  ["mortarboard", "Students", "Look up routes, pickup points and timings, request a seat, and see the assigned bus and driver once it is approved."],
  ["building-gear", "Transport office", "Keeps buses, drivers, routes, stops, schedules, fees and student assignments in one place, and publishes notices."],
  ["person-badge", "Drivers", "See their own bus, route, stops, schedule and how many students board at each stop."],
];

export default function About() {
  return (
    <div className="container section narrow">
      <h1>About the system</h1>
      <p className="lead">University transport at UOL covers hundreds of pickup points across Lahore, Sheikhupura, Kasur, Muridke and Sharaqpur. This system puts that information, and the requests that depend on it, in one place.</p>
      <h2>Why it was built</h2>
      <p>Bus routes, timings and pickup points were hard for students to look up, and the transport office kept buses, requests and student records by hand. Changes travelled slowly and records went out of date. Here, an update made by the office is what every student and driver sees next.</p>
      <h2>Who uses it</h2>
      <div className="who-grid">
        {WHO.map(([icon, title, text]) => <article key={title}><i className={`bi bi-${icon}`} aria-hidden="true" /><h3>{title}</h3><p>{text}</p></article>)}
      </div>
      <h2>What it does not do yet</h2>
      <p>Maps show where routes and stops are. They do not show moving buses, because the buses do not carry GPS devices that report to this system. Live tracking and online fee payment are planned as future work.</p>
      <h2>Project team</h2>
      <p>Developed by Samavia Sabir and Maham Mahmood as a Final Year Project in the Department of Technology, supervised by Imran Razzaq.</p>
    </div>
  );
}
