export default function getDateUtils()  {

    function formattedDate(dateObject) {
        // Accepts a Date, a date string (parsed via getDateTimeObject), or nothing (now).
        let dt = dateObject instanceof Date ? dateObject : (dateObject ? getDateTimeObject(dateObject) : new Date()),
            year = dt.getFullYear(),
            date = function () {
                let num = dt.getDate();
                return num < 10 ? `0${num}` : num;
            }(),
            month = function () {
                let num = dt.getMonth();
                return num < 9 ? `0${num + 1}` : num + 1;
            }();
        return `${month}-${date}-${year}`;
    }

    function getDateTimeObject(dateTime) {

        try {
            let dtObj;
            if(dateTime instanceof Date)    {
                dtObj = dateTime;
            }  else if(typeof dateTime === "number")    {
                dtObj = new Date(dateTime);
            } else if (typeof dateTime === "string" && dateTime.includes("-")) {
                dtObj = new Date(`${dateTime}`);
            }

            // dtObj.getPrototype
            if ((dateTime !== null && typeof dateTime !== "undefined") && dtObj instanceof Date) {
                return dtObj
            } else {
                throw Error("Invalid Date Object");
            }
        } catch (err) {
            return new Date();
        }

    }

    function dateTimeObject(dateObj) {

        let dateTime = getDateTimeObject(dateObj),
            months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
            days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
            month = months[dateTime.getMonth()],
            date = dateTime.getDate(),
            year = dateTime.getFullYear(),
            day = days[dateTime.getDay()],
            getCurrentTime = function (byTwelve = true) {
                let rawHours = dateTime.getHours(),
                    hours = function () {
                        if (byTwelve) {
                            // 12-hour clock: midnight -> 12 AM, noon -> 12 PM
                            let twelveHourFormat = rawHours % 12 === 0 ? 12 : rawHours % 12;
                            return twelveHourFormat < 10 ? `0${twelveHourFormat}` : twelveHourFormat;
                        } else {
                            return rawHours;
                        }
                    }(),
                    minutes = dateTime.getMinutes() < 10 ? `0${dateTime.getMinutes()}` : dateTime.getMinutes(),
                    seconds = dateTime.getSeconds() < 10 ? `0${dateTime.getSeconds()}` : dateTime.getSeconds(),
                    halfOfDay = rawHours >= 12 ? "PM" : "AM";

                return byTwelve ? `${hours}:${minutes}:${seconds} ${halfOfDay}` : `${hours}:${minutes}:${seconds}`;
            },
            time = getCurrentTime(),
            getCurrentDate = function (words = true, separator = "/") {

                let dateInWords = `${month} ${date}, ${year}`,
                    dateInNumbers = `${(dateTime.getMonth() + 1) < 10 ? `0${dateTime.getMonth() + 1}` : dateTime.getMonth() + 1}${separator}${date < 10 ? `0${date}` : date}${separator}${year}`

                return words ? dateInWords : dateInNumbers;
            },
            fullDate = `${getCurrentDate()} - ${day}`,
            fullDateTime = `${getCurrentDate()} - ${day} - ${getCurrentTime()}`;

        return {
            day,
            month,
            year,
            date,
            time,
            getCurrentTime,
            getCurrentDate,
            fullDate,
            fullDateTime
        }
    }

    function getTimeElapsed(time1, time2) {

        let diff = Math.abs(time2 - time1),
            milliseconds = Number((Math.round((diff % 1000)) / 1000).toFixed(2)),
            seconds = Math.floor((diff / 1000) % 60),
            minutes = Math.floor(((diff / 1000) / 60) % 60),
            hours = Math.floor((diff / 1000) / 60 / 60),
            secondsUnit = seconds > 1 ? "seconds" : "second",
            minutesUnit = minutes > 1 ? "minutes" : "minute",
            hoursUnit = hours > 1 ? "hours" : "hour";


        let elapsedTime = function () {

            let momentsPassed = "";

            if (hours >= 1) {
                momentsPassed = `${hours} ${hoursUnit} ${hours < 1 ? "has" : "have"} passed.`;
            } if (hours < 1 && minutes >= 1) {
                momentsPassed = `${minutes} ${minutesUnit} ${minutes < 1 ? "has" : "have"} passed.`;
            } if (hours < 1 && minutes < 1) {
                momentsPassed = `${seconds + milliseconds} ${secondsUnit} ${(seconds + milliseconds) < 1 ? "has" : "have"} passed.`
            }

            return {
                timeElapsed: `${hours} ${hoursUnit}, ${minutes} ${minutesUnit}, and ${seconds + milliseconds} ${secondsUnit}`,
                momentsPassed,
            }


        }();

        return elapsedTime;

    }

    function createZuluStartDate(dateObj) {
        let date = dateObj.getDate(),
            month = dateObj.getMonth(),
            year = dateObj.getFullYear(),
            hours = dateObj.getHours(),
            minutes = dateObj.getMinutes(),
            seconds = dateObj.getSeconds(),
            ms = dateObj.getMilliseconds(),


            dateStr = date < 10 ? `0${date}` : date,
            monthStr = month + 1 < 10 ? `0${month + 1}` : month + 1,
            hourStr = hours < 10 ? `0${hours}` : hours,
            minuteStr = minutes < 10 ? `0${minutes}` : minutes,
            secondStr = seconds < 10 ? `0${seconds}` : seconds,
            msStr = ms >= 100 ? ms : ms < 100 && ms >= 10 ? `0${ms}` : `00${ms}`;

        return new Date(`${year}-${monthStr}-${dateStr}T${hourStr}:${minuteStr}:${secondStr}.${msStr}+00:00`);
        // return new Date();
    }

    function getOffsetMinutesForTimezone(timeZone) {

        let date = new Date();
        const fmt = new Intl.DateTimeFormat("en-US", {
            timeZone,
            timeZoneName: "shortOffset",
        });
        const tzName = fmt.formatToParts(date).find(p => p.type === "timeZoneName").value; // e.g., "GMT+8" or "GMT+08:00"
        const m = tzName.match(/GMT([+-]\d{1,2})(?::(\d{2}))?/);
        if (!m) return 0; // fallback
        const h = parseInt(m[1], 10);
        const mm = m[2] ? parseInt(m[2], 10) : 0;
        return h * 60 + (h < 0 ? -mm : mm);

    }

    function toISOZeroOffset(input, tz) {

        try {
            if (!(input instanceof Date)) {
                input = new Date(input);
            }

            if (!(input instanceof Date)) {
                throw Error("Invalid date");
            }

            let zuluDate = createZuluStartDate(input),
                zuluDateMs = zuluDate.getTime(),
                offsetInMinutes = getOffsetMinutesForTimezone(tz),
                offsetMs = offsetInMinutes * 60 * 1000,
                newTimeInMs = zuluDateMs - offsetMs;


            return new Date(newTimeInMs).toISOString().replace("Z", "+00:00");
        } catch (err) {
            return null;
        }
    }

    function getHourlyDuration(numOfMinutes) {

        let hours = Math.floor(numOfMinutes / 60),
            minutes = numOfMinutes % 60;

        return {
            hours,
            minutes,
        }
    }

    function getDurationInMinutes(dateObj1, dateObj2) {
        let diffInMs = dateObj1.getTime() - dateObj2.getTime(),
            diffInSec = diffInMs / 1000,
            diffInMinutes = diffInSec / 60;

        return diffInMinutes;
    }

    function localDateToSelectedTimeZone(dateObj, selectedTimeZone) {
        let localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone,
            localTzOffset = getOffsetMinutesForTimezone(localTimezone),
            selectedTzOffset = getOffsetMinutesForTimezone(selectedTimeZone),
            totalTimeDiffMS = (selectedTzOffset - localTzOffset) * 60 * 1000;

        return new Date(dateObj.getTime() + totalTimeDiffMS);
    }

    function getFormattedTime(dateObj) {

        let currentHour = dateObj.getHours() % 12 === 0 ? 12 : dateObj.getHours() % 12,
            currentHalf = dateObj.getHours() / 12 >= 1 ? "PM" : "AM",
            hourStr = currentHour < 10 ? `0${currentHour}` : currentHour,
            minuteStr = dateObj.getMinutes() < 10 ? `0${dateObj.getMinutes()}` : dateObj.getMinutes();

        return `${hourStr}:${minuteStr} ${currentHalf}`;
    }

    function getIsoFormattedTime(hours, minutes, seconds) {
        return `${hours < 10 ? `0${hours}` : hours}:${minutes < 10 ? `0${minutes}` : minutes}:${seconds < 10 ? `0${seconds}` : seconds}`;
    }

    function fixTimeStr(timeStr) {
        timeStr = timeStr.replace("AM", " AM").replace("PM", " PM");

        let [time, halfDayMarker] = timeStr.split(" "),
            [hours, minutes] = time.split(":"),
            correctedHours = null;

        if (parseInt(hours) < 10) {
            correctedHours = `0${hours}`;
        } else {
            correctedHours = hours;
        }

        return `${correctedHours}:${minutes} ${halfDayMarker}`;
    }

    /* Month date utilities */

    function getCurrentMonthByIndex(monthIndex) {
        let monthsArray = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

        return monthIndex <= monthsArray.length - 1 ? monthsArray[monthIndex] : monthsArray[0];
    }

    function getNextMonth(dateObj) {
        let monthsArray = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
            monthIndex = dateObj.getMonth(),
            nextMonth = monthIndex + 1 <= monthsArray.length - 1 ? monthsArray[monthIndex + 1] : monthsArray[0],
            year = dateObj.getFullYear();


        if (nextMonth === "January") {
            year += 1;
        }

        return new Date(`${nextMonth} 1, ${year}`);
    }

    function getPrevMonth(dateObject) {
        let monthsArray = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
            monthIndex = dateObject.getMonth(),
            currentMonth = monthsArray[monthIndex],
            currentDate = dateObject.getDate(),
            year = dateObject.getFullYear(),
            prevMonth = monthsArray[monthIndex - 1],
            date = 1;

        if(monthIndex === 0)    {
            prevMonth = monthsArray[11];
            year = year - 1;
        }

        if(currentDate > 28) {
            let prevMonthDays = getNumberOfDaysOfMonth(new Date(`${prevMonth} ${year}`));
            if(prevMonthDays >= currentDate) {
                date = currentDate;
            } else  {
                date = prevMonthDays;
            }
        }

        return new Date(`${prevMonth} ${date}, ${year}`);
    }

    function getNumberOfDaysOfMonth(dateObj) {
        let date = new Date(dateObj);
        // Day 0 of the next month is the last day of this month — DST-safe.
        return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    }

    function getFormattedDateStr(scheduledDateObj) {
        return `${getCurrentMonthByIndex(scheduledDateObj.getMonth())} ${scheduledDateObj.getDate()}, ${scheduledDateObj.getFullYear()}`;
    }

    function toLocalBusinessTimeZone(dateObj, businessTimeZone)  {
        let localTimezone =  Intl.DateTimeFormat().resolvedOptions().timeZone,
            localTzOffset = getOffsetMinutesForTimezone(localTimezone),
            businessTzOffset = getOffsetMinutesForTimezone(businessTimeZone),
            totalTimeDiffMS = (businessTzOffset - localTzOffset) * 60 * 1000;

        return new Date(dateObj.getTime() + totalTimeDiffMS);
    }

    function createTzScheduleObject(scheduledDate, timeOfDay, timeZone) {

        try {

            timeOfDay = timeOfDay.includes("T") ? timeOfDay.split("T").pop() : timeOfDay;

            let scheduledDateObj = new Date(scheduledDate),
                timeInputString = `${scheduledDateObj.toISOString().split("T").shift()}T${timeOfDay}`,
                isoZeroOffset = toISOZeroOffset(timeInputString, timeZone),
                zeroOffsetDateObj;

            if (!isoZeroOffset) {
                timeInputString = `${getFormattedDateStr(scheduledDateObj)} ${timeOfDay}`;
                isoZeroOffset = toISOZeroOffset(timeInputString, timeZone);
            }

            zeroOffsetDateObj = new Date(isoZeroOffset);

            if (!(zeroOffsetDateObj instanceof Date)) {
                throw Error("Invalid Date Object");
            }

            let lbtzDateObj = toLocalBusinessTimeZone(zeroOffsetDateObj, timeZone),
                isoStringFullDate = lbtzDateObj.toISOString(),
                month = lbtzDateObj.getMonth(),
                date = lbtzDateObj.getDate(),
                year = lbtzDateObj.getFullYear(),
                hours = lbtzDateObj.getHours(),
                minutes = lbtzDateObj.getMinutes(),
                seconds = lbtzDateObj.getSeconds(),
                isoStringDate = getISOFormattedDate(lbtzDateObj),
                isoStringTime = getIsoFormattedTime(hours, minutes, seconds) + ".000",
                formattedDate = getFormattedDateStr(lbtzDateObj);

            return {
                lbtzDateObj,
                isoStringFullDate,
                month,
                date,
                year,
                hours,
                minutes,
                seconds,
                isoStringDate,
                isoStringTime,
                formattedDate
            }


        } catch (err) {
            
            return {
                statusOk: false,
                message: err.message,
                src: "createLbtzSchedule"
            }

        }
    }

    /* 

        Date Range Functions

    */

    function getISOFormattedDate(dateObject) {
        let date = dateObject.getDate() < 10 ? `0${dateObject.getDate()}` : dateObject.getDate(),
            monthIndex = dateObject.getMonth(),
            month = monthIndex + 1 < 10 ? `0${monthIndex + 1}` : monthIndex + 1;
        return `${dateObject.getFullYear()}-${month}-${date}`;
    }

    function createDateRangeObject(dateObject, lastDateObject = null) {
        let formattedStartDate = getISOFormattedDate(dateObject),
            nextMonthDateObject = getNextMonth(dateObject),
            formattedEndDate = lastDateObject ? getISOFormattedDate(lastDateObject) : getISOFormattedDate(nextMonthDateObject);

        return {
            formattedStartDate,
            formattedEndDate,
            nextMonthDateObject
        }
    }

    function checkDateFlow(startDate, endDate) {
        let start = new Date(startDate),
            end = new Date(endDate);
        return start.getTime() > end.getTime() ? "backward" : "forward";
    }

    function getForwardDateRangeObjects(startDate, endDate) {

        let currentDateMonth = getCurrentMonthByIndex(startDate.getMonth()),
            endDateMonth = getCurrentMonthByIndex(endDate.getMonth()),
            dateRangeObjectArrays = [];

        while (startDate.getTime() < endDate.getTime()) {

            let numberOfDays = getNumberOfDaysOfMonth(startDate),
                stDt, edDt, dateRangeObject,
                oneDay = 1000 * 60 * 60 * 24;

            if (currentDateMonth === endDateMonth && startDate.getFullYear() === endDate.getFullYear()) {
                stDt = new Date(new Date(`${currentDateMonth} ${startDate.getDate()}, ${startDate.getFullYear()}`).getTime() + oneDay);
                edDt = new Date(`${endDateMonth} ${endDate.getDate()}, ${endDate.getFullYear()}`);
            } else {
                stDt = new Date(new Date(`${currentDateMonth} ${startDate.getDate()}, ${startDate.getFullYear()}`).getTime() + oneDay);
                edDt = new Date(`${currentDateMonth} ${numberOfDays}, ${startDate.getFullYear()}`);
            }
            dateRangeObject = createDateRangeObject(stDt, edDt);

            dateRangeObjectArrays.push(dateRangeObject);

            startDate = getNextMonth(startDate);
            currentDateMonth = getCurrentMonthByIndex(startDate.getMonth());

        }

        return dateRangeObjectArrays;

    }


    function getBackwardDateRangeObjects(startDate, endDate) {

        return getForwardDateRangeObjects(endDate, startDate).reverse();

    }

    function getDateRangeObjects(startDate, endDate) {

        let dateFlow = checkDateFlow(startDate, endDate);

        return dateFlow === "backward" ? getBackwardDateRangeObjects(startDate, endDate) : getForwardDateRangeObjects(startDate, endDate);

    }

    function getDateRangeObjectsWithIsoZeroOffset(startDate, endDate, timeZone) {
        let dateRanges = getDateRangeObjects(startDate, endDate);

        return dateRanges.map(item => {

            let { formattedStartDate, formattedEndDate } = item,
                ztzStartDate = toISOZeroOffset(`${formattedStartDate}T00:00:00`, timeZone),
                ztzEndDate = toISOZeroOffset(`${formattedEndDate}T23:59:59`, timeZone);

            return {
                ...item,
                ztzStartDate,
                ztzEndDate,
            }

        });

    }

    /* ── Date arithmetic & cron (mission #7, 2026-12-18) ──────────────────────────

       DST/timezone correctness is the whole point of these functions, so every
       calendar-domain computation converts the exact instant to wall-clock parts
       in the target IANA zone (Intl), does INTEGER arithmetic on wall-clock
       fields, then re-anchors the wall time to an instant with an
       existence-checked offset resolution. Never naive ms math across a DST
       boundary — the getNumberOfDaysOfMonth lesson.

       Published contracts (mirrored in docs/date-utils.md):
       • Calendar units (day/week/month/quarter/year) preserve WALL-CLOCK time of
         day: +1 day across a spring-forward lands at the same local time-of-day.
       • Absolute units (hour/minute/second/millisecond) add real elapsed time.
       • Month arithmetic CLAMPS day-of-month: Jan-31 + 1 month → Feb-28/29.
       • Nonexistent wall times (spring-forward gap) are normalized FORWARD to
         the closest instant after the transition (timeOfDayExisted: false).
       • Ambiguous wall times (fall-back) resolve to the EARLIER instant, so a
         cron schedule on a repeated hour fires exactly once per wall-clock label.
       • Every function returns { statusOk: false, message, timeZone } on bad
         input (invalid date, unit, timezone) — it never throws across the MCP wire.
       ────────────────────────────────────────────────────────────────────────── */

    const DAY_MS = 24 * 60 * 60 * 1000;
    const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

    // Absolute (real-elapsed-time) units; the rest are calendar units.
    const ABSOLUTE_UNIT_MS = { millisecond: 1, second: 1000, minute: 60000, hour: 3600000 };
    const UNIT_ALIASES = {
        ms: "millisecond", msec: "millisecond", millisecond: "millisecond",
        s: "second", sec: "second", second: "second",
        m: "minute", min: "minute", minute: "minute",
        h: "hour", hr: "hour", hour: "hour",
        d: "day", day: "day",
        w: "week", wk: "week", week: "week",
        mo: "month", month: "month",
        q: "quarter", quarter: "quarter",
        y: "year", yr: "year", year: "year",
    };

    function resolvedHostTimeZone() {
        return Intl.DateTimeFormat().resolvedOptions().timeZone;
    }

    function normalizeUnit(unit) {
        if (typeof unit !== "string") return null;
        const raw = unit.trim().toLowerCase();
        return UNIT_ALIASES[raw] || UNIT_ALIASES[raw.replace(/s$/, "")] || null;
    }

    // Intl formatters are expensive to build; cache per zone. Throws RangeError
    // for invalid IANA zones — callers catch and return statusOk:false.
    const _tzFormatterCache = new Map();
    function tzFormatter(timeZone) {
        let fmt = _tzFormatterCache.get(timeZone);
        if (!fmt) {
            fmt = new Intl.DateTimeFormat("en-US", {
                timeZone,
                year: "numeric", month: "2-digit", day: "2-digit",
                hour: "2-digit", minute: "2-digit", second: "2-digit",
                hourCycle: "h23",
            });
            _tzFormatterCache.set(timeZone, fmt);
        }
        return fmt;
    }

    // Instant → wall-clock parts in `timeZone`. Milliseconds come from the epoch
    // itself: Intl exposes no sub-second field and fractional seconds are TZ-invariant.
    function getWallClockParts(instant, timeZone) {
        const t = instant instanceof Date ? instant.getTime() : Number(instant);
        const parts = tzFormatter(timeZone).formatToParts(t);
        const num = (type) => parseInt(parts.find(p => p.type === type).value, 10);
        return {
            year: num("year"),
            month: num("month"),
            day: num("day"),
            hours: num("hour"),
            minutes: num("minute"),
            seconds: num("second"),
            milliseconds: ((t % 1000) + 1000) % 1000,
        };
    }

    function wallToUtcMs(w) {
        return Date.UTC(w.year, w.month - 1, w.day, w.hours, w.minutes, w.seconds, w.milliseconds);
    }

    // Offset of `timeZone` at instant t, as (wall-time-read-as-UTC) − t, in ms.
    function offsetAtInstant(t, timeZone) {
        return wallToUtcMs(getWallClockParts(t, timeZone)) - t;
    }

    // Wall time in `timeZone` → the exact instant it represents.
    // Probing offsets around the target covers single transitions near the wall
    // time; candidates are round-trip verified (instant → wall === target):
    //   normal        → { exists: true,  ambiguous: false }
    //   spring-forward gap → { exists: false } — normalized FORWARD to the
    //                        closest candidate whose wall time passed the target
    //   fall-back ambiguity → { exists: true, ambiguous: true } with the EARLIER instant
    function zonedWallTimeToInstant(wall, timeZone) {
        const target = wallToUtcMs(wall);
        const probes = [target - 26 * 3600000, target, target + 26 * 3600000];
        const candidates = [...new Set(probes.map(t => target - offsetAtInstant(t, timeZone)))];
        const exact = candidates.filter(i => wallToUtcMs(getWallClockParts(i, timeZone)) === target);
        if (exact.length >= 2) return { instantMs: Math.min(...exact), exists: true, ambiguous: true };
        if (exact.length === 1) return { instantMs: exact[0], exists: true, ambiguous: false };
        const overshoots = candidates.filter(i => wallToUtcMs(getWallClockParts(i, timeZone)) > target);
        return { instantMs: overshoots.length ? Math.min(...overshoots) : Math.max(...candidates), exists: false, ambiguous: false };
    }

    function wallDateOrdinal(w) {
        return Date.UTC(w.year, w.month - 1, w.day) / DAY_MS;
    }

    function ordinalToWallDate(ord) {
        const d = new Date(ord * DAY_MS);
        return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
    }

    function ordinalToIsoDate(ord) {
        return new Date(ord * DAY_MS).toISOString().slice(0, 10);
    }

    function daysInMonthUTC(year, month1) {
        return new Date(Date.UTC(year, month1, 0)).getUTCDate();
    }

    // Wall month shift with day-of-month clamp (Jan-31 + 1 → Feb-28/29).
    function shiftWallMonths(w, addMonths) {
        const total = (w.year * 12 + (w.month - 1)) + addMonths;
        const year = Math.floor(total / 12);
        const month = (total % 12) + 1;
        return {
            year, month,
            day: Math.min(w.day, daysInMonthUTC(year, month)),
            hours: w.hours, minutes: w.minutes, seconds: w.seconds, milliseconds: w.milliseconds,
        };
    }

    // Strict input coercion: Date | epoch ms | parseable string → epoch ms.
    // null/undefined/"" mean "now". Throws on unparseable input (public callers catch).
    // When `tz` is given, a BARE ISO string (no Z / no ±HH:MM offset — e.g.
    // "2026-03-28" or "2026-03-28T09:00:00") is interpreted as wall-clock time
    // in `tz`, never as UTC or host-local (Date()'s ambiguity is a silent-error
    // zone). Offset-bearing strings, epoch numbers, and Date objects are exact
    // instants; exotic strings ("May 5, 2023") fall back to Date() host-local.
    const ISO_DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    const ISO_BARE_RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.(\d{1,3}))?$/;

    function resolveInputDateMs(value, tz) {
        if (value instanceof Date) {
            if (Number.isNaN(value.getTime())) throw new Error("Invalid Date object");
            return value.getTime();
        }
        if (typeof value === "number") {
            if (!Number.isFinite(value)) throw new Error("Invalid epoch number");
            return value;
        }
        if (typeof value === "string" && value.trim() !== "") {
            const s = value.trim();
            const m = s.match(ISO_DATE_ONLY_RE) || s.match(ISO_BARE_RE);
            if (m) {
                const timeless = ISO_DATE_ONLY_RE.test(s);
                const w = {
                    year: +m[1], month: +m[2], day: +m[3],
                    hours: timeless ? 0 : +m[4],
                    minutes: timeless ? 0 : +m[5],
                    seconds: !timeless && m[6] ? +m[6] : 0,
                    milliseconds: !timeless && m[7] ? parseInt(m[7].padEnd(3, "0"), 10) : 0,
                };
                return zonedWallTimeToInstant(w, tz).instantMs;
            }
            const d = new Date(s);
            if (Number.isNaN(d.getTime())) throw new Error(`Unparseable date string "${value}"`);
            return d.getTime();
        }
        if (value === null || value === undefined || value === "") return Date.now();
        throw new Error(`Unsupported date input ${JSON.stringify(value)}`);
    }

    // Uniform success envelope for instant results.
    function dateResult(epochMs, timeZone, timeOfDayExisted) {
        const local = getWallClockParts(epochMs, timeZone);
        const dayOfWeek = new Date(Date.UTC(local.year, local.month - 1, local.day)).getUTCDay();
        return {
            statusOk: true,
            iso: new Date(epochMs).toISOString(),
            epochMs,
            timeZone,
            local: { ...local, dayOfWeek, dayName: DAY_NAMES[dayOfWeek] },
            timeOfDayExisted,
        };
    }

    function addSubtractDate(date, amount, unit, options = {}) {
        const tz = options.timeZone || resolvedHostTimeZone();
        try {
            const startMs = resolveInputDateMs(date, tz);
            const u = normalizeUnit(unit);
            if (!u) {
                return { statusOk: false, timeZone: tz, message: `Unsupported unit "${unit}" — use millisecond|second|minute|hour|day|week|month|quarter|year` };
            }
            if (!Number.isInteger(amount)) {
                return { statusOk: false, timeZone: tz, message: `amount must be an integer, got ${JSON.stringify(amount)}` };
            }
            if (u in ABSOLUTE_UNIT_MS) {
                // Real elapsed time — DST shifts change the wall clock, by design.
                return dateResult(startMs + amount * ABSOLUTE_UNIT_MS[u], tz, true);
            }
            const w = getWallClockParts(startMs, tz);
            let target;
            if (u === "day" || u === "week") {
                const wd = ordinalToWallDate(wallDateOrdinal(w) + amount * (u === "week" ? 7 : 1));
                target = { ...wd, hours: w.hours, minutes: w.minutes, seconds: w.seconds, milliseconds: w.milliseconds };
            } else {
                target = shiftWallMonths(w, amount * (u === "year" ? 12 : u === "quarter" ? 3 : 1));
            }
            const anchored = zonedWallTimeToInstant(target, tz);
            return dateResult(anchored.instantMs, tz, anchored.exists);
        } catch (err) {
            return { statusOk: false, timeZone: tz, message: err.message };
        }
    }

    function datesBetween(from, to, options = {}) {
        const tz = options.timeZone || resolvedHostTimeZone();
        try {
            const fromMs = resolveInputDateMs(from, tz);
            const toMs = resolveInputDateMs(to, tz);
            const u = normalizeUnit(options.unit || "day");
            if (!u) {
                return { statusOk: false, timeZone: tz, message: `Unsupported unit "${options.unit}" — use millisecond|second|minute|hour|day|week|month|quarter|year` };
            }
            if (u in ABSOLUTE_UNIT_MS) {
                return { statusOk: true, unit: u, value: Math.trunc((toMs - fromMs) / ABSOLUTE_UNIT_MS[u]) };
            }
            const wa = getWallClockParts(fromMs, tz);
            const wb = getWallClockParts(toMs, tz);
            if (u === "day" || u === "week") {
                // Calendar days: wall-date distance, DST transitions ignored by design.
                const days = wallDateOrdinal(wb) - wallDateOrdinal(wa);
                return { statusOk: true, unit: u, value: u === "week" ? Math.trunc(days / 7) : days };
            }
            // Complete calendar months (day-preserving, clamped anniversaries),
            // computed forward from the earlier bound and re-signed.
            let sign = 1, A = wa, B = wb;
            if (toMs < fromMs) { sign = -1; A = wb; B = wa; }
            const laterMs = Math.max(fromMs, toMs);
            let months = (B.year - A.year) * 12 + (B.month - A.month);
            if (months > 0) {
                const probe = zonedWallTimeToInstant(shiftWallMonths(A, months), tz).instantMs;
                if (probe > laterMs) months -= 1;
            }
            return { statusOk: true, unit: u, value: sign * Math.trunc(months / (u === "year" ? 12 : u === "quarter" ? 3 : 1)) };
        } catch (err) {
            return { statusOk: false, timeZone: tz, message: err.message };
        }
    }

    // Holiday keys are wall-clock ISO dates in the target zone; a bare
    // "YYYY-MM-DD" string is taken as that local date directly.
    function holidayKeyToIsoDate(h, tz) {
        if (typeof h === "string" && /^\d{4}-\d{2}-\d{2}$/.test(h.trim())) return h.trim();
        const w = getWallClockParts(resolveInputDateMs(h, tz), tz);
        return ordinalToIsoDate(wallDateOrdinal(w));
    }

    function addBusinessDays(date, days, options = {}) {
        const tz = options.timeZone || resolvedHostTimeZone();
        try {
            const startMs = resolveInputDateMs(date, tz);
            if (!Number.isInteger(days)) {
                return { statusOk: false, timeZone: tz, message: `days must be an integer, got ${JSON.stringify(days)}` };
            }
            if (Math.abs(days) > 100000) {
                return { statusOk: false, timeZone: tz, message: "days out of range (|days| ≤ 100000)" };
            }
            const holidays = new Set((options.holidays || []).map(h => holidayKeyToIsoDate(h, tz)));
            const w = getWallClockParts(startMs, tz);
            let ord = wallDateOrdinal(w);
            if (days !== 0) {
                const step = days > 0 ? 1 : -1;
                let counted = 0;
                const n = Math.abs(days);
                while (counted < n) {
                    ord += step;
                    const dow = new Date(ord * DAY_MS).getUTCDay();
                    if (dow >= 1 && dow <= 5 && !holidays.has(ordinalToIsoDate(ord))) counted += 1;
                }
            }
            const wallDate = ordinalToWallDate(ord);
            const anchored = zonedWallTimeToInstant(
                { ...wallDate, hours: w.hours, minutes: w.minutes, seconds: w.seconds, milliseconds: w.milliseconds }, tz);
            return dateResult(anchored.instantMs, tz, anchored.exists);
        } catch (err) {
            return { statusOk: false, timeZone: tz, message: err.message };
        }
    }

    function weekBoundary(date, options, endOfDay) {
        const tz = (options && options.timeZone) || resolvedHostTimeZone();
        try {
            const startMs = resolveInputDateMs(date, tz);
            const weekStartsOn = options && options.weekStartsOn !== undefined && options.weekStartsOn !== null ? options.weekStartsOn : 0;
            if (!Number.isInteger(weekStartsOn) || weekStartsOn < 0 || weekStartsOn > 6) {
                return { statusOk: false, timeZone: tz, message: "weekStartsOn must be an integer 0 (Sunday) … 6 (Saturday)" };
            }
            const w = getWallClockParts(startMs, tz);
            const ord = wallDateOrdinal(w);
            const dow = new Date(ord * DAY_MS).getUTCDay();
            let targetOrd = ord - (((dow - weekStartsOn) % 7 + 7) % 7);
            if (endOfDay) targetOrd += 6;
            const wallDate = ordinalToWallDate(targetOrd);
            const anchored = zonedWallTimeToInstant(
                endOfDay
                    ? { ...wallDate, hours: 23, minutes: 59, seconds: 59, milliseconds: 999 }
                    : { ...wallDate, hours: 0, minutes: 0, seconds: 0, milliseconds: 0 }, tz);
            return dateResult(anchored.instantMs, tz, anchored.exists);
        } catch (err) {
            return { statusOk: false, timeZone: tz, message: err.message };
        }
    }

    function startOfWeek(date, options = {}) { return weekBoundary(date, options, false); }
    function endOfWeek(date, options = {}) { return weekBoundary(date, options, true); }

    function monthBoundary(date, options, endOfDay) {
        const tz = (options && options.timeZone) || resolvedHostTimeZone();
        try {
            const startMs = resolveInputDateMs(date, tz);
            const w = getWallClockParts(startMs, tz);
            const anchored = zonedWallTimeToInstant(
                endOfDay
                    ? { year: w.year, month: w.month, day: daysInMonthUTC(w.year, w.month), hours: 23, minutes: 59, seconds: 59, milliseconds: 999 }
                    : { year: w.year, month: w.month, day: 1, hours: 0, minutes: 0, seconds: 0, milliseconds: 0 }, tz);
            return dateResult(anchored.instantMs, tz, anchored.exists);
        } catch (err) {
            return { statusOk: false, timeZone: tz, message: err.message };
        }
    }

    function startOfMonth(date, options = {}) { return monthBoundary(date, options, false); }
    function endOfMonth(date, options = {}) { return monthBoundary(date, options, true); }

    /*
        Cron (Vixie 5-field grammar)

        "minute hour dayOfMonth month dayOfWeek" with "*", numbers, ranges
        a-b (no wrap-around), lists a,b,c, and steps — "*" or "a-b" or "a"
        followed by /n (bare a/n means a–max per Vixie). Month names JAN…DEC
        and day names SUN…SAT are accepted (3 letters, any case). dayOfWeek
        accepts 0-7 with both 0 and 7 = Sunday; a range ending at 7 (e.g. 5-7)
        includes Sunday. Vixie OR-semantics: when BOTH dayOfMonth and dayOfWeek
        are restricted (text is not exactly "*"), a day matches if EITHER matches.
    */

    const CRON_FIELD_DEFS = [
        { name: "minute", min: 0, max: 59 },
        { name: "hour", min: 0, max: 23 },
        { name: "dayOfMonth", min: 1, max: 31 },
        { name: "month", min: 1, max: 12 },
        { name: "dayOfWeek", min: 0, max: 6 },
    ];
    const CRON_MONTH_NAMES = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    const CRON_DAY_NAMES = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

    function parseCronField(raw, def) {
        const values = new Set();
        const nameMap = def.name === "month" ? CRON_MONTH_NAMES : def.name === "dayOfWeek" ? CRON_DAY_NAMES : null;
        // dow accepts 0–7 (both 0 and 7 = Sunday); 7 is folded to 0 only when a
        // value is EMITTED, never before range comparison ("5-7" must mean 5,6,Sun).
        const max = def.name === "dayOfWeek" ? 7 : def.max;
        const foldDow = (v) => (def.name === "dayOfWeek" && v === 7 ? 0 : v);
        const atom = (token) => {
            let v;
            if (nameMap && /^[a-z]{3}$/i.test(token)) v = nameMap[token.toLowerCase()];
            else if (/^\d+$/.test(token)) v = parseInt(token, 10);
            if (v === undefined || v === null) throw new Error(`Invalid token "${token}" in ${def.name} field`);
            if (v < def.min || v > max) throw new Error(`"${token}" out of range for ${def.name} (${def.min}–${max})`);
            return v;
        };
        for (const item of raw.split(",")) {
            if (!item) throw new Error(`Empty list item in ${def.name} field`);
            let body = item, step = 1;
            const slash = item.indexOf("/");
            if (slash !== -1) {
                body = item.slice(0, slash);
                const stepStr = item.slice(slash + 1);
                if (!/^\d+$/.test(stepStr) || parseInt(stepStr, 10) < 1) {
                    throw new Error(`Invalid step "/${stepStr}" in ${def.name} field`);
                }
                step = parseInt(stepStr, 10);
            }
            let start, end;
            if (body === "*") {
                start = def.min; end = def.max;
            } else {
                const dash = body.indexOf("-", 1);
                if (dash > 0) {
                    start = atom(body.slice(0, dash));
                    end = atom(body.slice(dash + 1));
                    if (start === 7 && end === 7) { values.add(0); continue; } // "7-7" → Sunday only
                    if (end === 7) { values.add(0); end = 6; }                  // "5-7" → 5,6,Sun
                    if (start === 7) start = 0;                                 // "7-1" → Sun–Mon
                    if (start > end) throw new Error(`Reversed range "${body}" in ${def.name} field (wrap-around is not supported)`);
                } else if (slash !== -1) {
                    start = foldDow(atom(body)); end = def.max; // a/n ⇒ a–max (Vixie)
                } else {
                    start = end = foldDow(atom(body));
                }
            }
            for (let v = start; v <= end; v += step) values.add(v);
        }
        if (!values.size) throw new Error(`Empty ${def.name} field`);
        return [...values].sort((a, b) => a - b);
    }

    function parseCron(expression) {
        if (typeof expression !== "string") {
            return { statusOk: false, message: "Cron expression must be a string" };
        }
        const trimmed = expression.trim();
        const rawFields = trimmed.split(/\s+/);
        if (rawFields.length !== 5) {
            return { statusOk: false, expression: trimmed, message: `Expected 5 whitespace-separated fields (minute hour dayOfMonth month dayOfWeek), got ${rawFields.length}` };
        }
        try {
            const out = { statusOk: true, expression: trimmed };
            for (let i = 0; i < 5; i++) out[CRON_FIELD_DEFS[i].name] = parseCronField(rawFields[i], CRON_FIELD_DEFS[i]);
            out.domRestricted = rawFields[2] !== "*";
            out.dowRestricted = rawFields[4] !== "*";
            return out;
        } catch (err) {
            return { statusOk: false, expression: trimmed, message: err.message };
        }
    }

    function nextRuns(expression, timeZone, count = 5, options = {}) {
        const tz = timeZone || resolvedHostTimeZone();
        try {
            const parsed = parseCron(expression);
            if (!parsed.statusOk) {
                return { statusOk: false, expression: parsed.expression ?? String(expression), timeZone: tz, message: parsed.message, runs: [] };
            }
            if (!Number.isInteger(count) || count < 1 || count > 1000) {
                return { statusOk: false, expression: parsed.expression, timeZone: tz, message: "count must be an integer 1–1000", runs: [] };
            }
            const afterMs = (options.after === undefined || options.after === null)
                ? Date.now()
                : resolveInputDateMs(options.after, tz);
            const monthSet = new Set(parsed.month);
            const domSet = new Set(parsed.dayOfMonth);
            const dowSet = new Set(parsed.dayOfWeek);
            const domOr = parsed.domRestricted && parsed.dowRestricted; // Vixie OR semantics
            const runs = [];
            let ord = wallDateOrdinal(getWallClockParts(afterMs, tz));
            // ~20-year window: covers Feb-29 century gaps and flags impossible
            // expressions (e.g. Feb 31) instead of looping forever.
            const MAX_DAYS = 5 * 1461;
            for (let day = 0; day < MAX_DAYS && runs.length < count; day++, ord++) {
                const wallDate = ordinalToWallDate(ord);
                if (!monthSet.has(wallDate.month)) continue;
                const dow = new Date(ord * DAY_MS).getUTCDay();
                const dayOk = domOr
                    ? (domSet.has(wallDate.day) || dowSet.has(dow))
                    : (domSet.has(wallDate.day) && dowSet.has(dow));
                if (!dayOk) continue;
                for (const hour of parsed.hour) {
                    if (runs.length >= count) break;
                    for (const minute of parsed.minute) {
                        if (runs.length >= count) break;
                        const anchored = zonedWallTimeToInstant(
                            { ...wallDate, hours: hour, minutes: minute, seconds: 0, milliseconds: 0 }, tz);
                        // Nonexistent wall times (spring-forward gap) never fire.
                        if (!anchored.exists) continue;
                        if (anchored.instantMs >= afterMs) runs.push(anchored.instantMs);
                    }
                }
            }
            runs.sort((a, b) => a - b);
            const result = {
                statusOk: true,
                expression: parsed.expression,
                timeZone: tz,
                runs: runs.slice(0, count).map(ms => {
                    const w = getWallClockParts(ms, tz);
                    const dow = new Date(Date.UTC(w.year, w.month - 1, w.day)).getUTCDay();
                    return { iso: new Date(ms).toISOString(), epochMs: ms, local: { ...w, dayOfWeek: dow, dayName: DAY_NAMES[dow] } };
                }),
            };
            if (result.runs.length < count) {
                result.message = "Search window exhausted — fewer runs than requested (expression may be impossible, e.g. February 31)";
            }
            return result;
        } catch (err) {
            return { statusOk: false, timeZone: tz, message: err.message, runs: [] };
        }
    }

    return {
        formattedDate,
        getDateTimeObject,
        dateTimeObject,
        getTimeElapsed,
        createZuluStartDate,
        getOffsetMinutesForTimezone,
        toISOZeroOffset,
        getHourlyDuration,
        getDurationInMinutes,
        localDateToSelectedTimeZone,
        getFormattedTime,
        getIsoFormattedTime,
        fixTimeStr,
        getCurrentMonthByIndex,
        getNextMonth,
        getPrevMonth,
        getNumberOfDaysOfMonth,
        getFormattedDateStr,
        toLocalBusinessTimeZone,
        createTzScheduleObject,
        getISOFormattedDate,
        createDateRangeObject,
        checkDateFlow,
        getForwardDateRangeObjects,
        getBackwardDateRangeObjects,
        getDateRangeObjects,
        getDateRangeObjectsWithIsoZeroOffset,
        // Date arithmetic & cron (mission #7)
        addSubtractDate,
        datesBetween,
        addBusinessDays,
        startOfWeek,
        endOfWeek,
        startOfMonth,
        endOfMonth,
        parseCron,
        nextRuns,
    }
}


