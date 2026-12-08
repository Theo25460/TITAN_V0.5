// E3: the suite asserts clock times ("sam. 14 nov. à 08:00"), so it must not depend on the time zone of the machine that runs it:
// CI is UTC, a developer machine or an audit session may be in Europe/Paris, where sessionMatch.test.tsx failed by one hour
// (08/12/2026). Set here, in the parent process, before the workers start: a test sandbox only sees a copy of process.env.
module.exports = async () => {
  process.env.TZ = "UTC";
};
