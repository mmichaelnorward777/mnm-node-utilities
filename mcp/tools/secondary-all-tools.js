/**
 * The COMPLETE MCP tool-descriptor catalog for mnm-node-utilities (169 descriptors;
 * the callback registry adds 8 more at runtime → 177 total names, 165 registrable
 * — the 12 isSync variants ship as library calls per the host contract).
 *
 * Relocated here from the repository root (`tools.js`) on 2026-12-14 so the MCP
 * tool layer lives with the MCP server. The root `index.js` still re-exports
 * `getMcpTools` from this file, so the documented host contract
 * (`import { getMcpTools } from 'mnm-node-utilities'`) keeps working.
 *
 * The library remains the source of truth for tool behavior; the server selects
 * a subset via its toolset option (see mcp/tools/primary-reduced.js).
 */
/**
 * MCP progress notifications (mission #6b). Returns undefined unless the call
 * carries a progress token in its `_meta` (i.e. the client asked for updates).
 * The library's long walkers call the returned reporter once per processed
 * unit; we count units (monotonic per spec) and throttle to at most one
 * `notifications/progress` per intervalMs — except the FIRST report, which
 * always fires so even small operations prove the path end-to-end. Progress
 * is best-effort: a vanished client must never break the tool call.
 */
function progressReporterFor(extra, { intervalMs = 200, label = "units" } = {}) {
  const progressToken = extra?._meta?.progressToken;
  if (progressToken === undefined || progressToken === null || typeof extra?.sendNotification !== "function") {
    return undefined;
  }
  let done = 0;
  let lastSent = 0;
  return (info) => {
    done += 1;
    const now = Date.now();
    if (lastSent !== 0 && now - lastSent < intervalMs) return;
    lastSent = now;
    const last = info?.path ? String(info.path).split(/[\\/]/).pop() : "";
    void extra
      .sendNotification({
        method: "notifications/progress",
        params: { progressToken, progress: done, message: `${label}: ${done}${last ? ` (last: ${last})` : ""}` }
      })
      .catch(() => { /* client gone mid-call — progress is best-effort */ });
  };
}

export default function getMcpTools(z, utils) {
  // Shared schema fragments (mission #7 date-arithmetic family).
  const localParts = z.object({
    year: z.number(), month: z.number(), day: z.number(),
    hours: z.number(), minutes: z.number(), seconds: z.number(), milliseconds: z.number(),
    dayOfWeek: z.number().describe("0 = Sunday … 6 = Saturday"),
    dayName: z.string()
  });
  const dateResult = z.object({
    statusOk: z.boolean(),
    message: z.string().optional().describe("Failure reason when statusOk is false"),
    iso: z.string().optional().describe("Exact instant, UTC ISO"),
    epochMs: z.number().optional(),
    timeZone: z.string(),
    local: localParts.optional().describe("Wall-clock breakdown in timeZone"),
    timeOfDayExisted: z.boolean().optional().describe("false when a nonexistent wall time (DST gap) was normalized forward")
  });
  const calendarUnits = z.enum(["millisecond", "second", "minute", "hour", "day", "week", "month", "quarter", "year"]);
  const mcpTools = {
    // DATE-UTILS
    formattedDate: {
      urlName: "formatted-date",
      title: "Date Formatted",
      description: "Formats a date object into a string in the format MM-DD-YYYY. If no date is provided, uses the current date.",
      inputSchema: z.object({
        date: z.string().optional().describe("A date string (defaults to current date)")
      }),
      outputSchema: z.object({
        result: z.string().describe("Formatted date string in MM-DD-YYYY format (e.g., '05-23-2023')")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ date }) => {
        const result = utils.formattedDate(date);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getDateTimeObject: {
      urlName: "get-date-time-object",
      title: "Get Date Time Object",
      description: "Parses various input formats into a standard JavaScript Date object. Accepts Date objects, Unix timestamps (numbers), or date strings containing '-' (e.g., '2023-05-05'). Returns current date if input is invalid.",
      inputSchema: z.object({
        dateInput: z.string().describe("Input to parse. Can be a Date object, number (Unix timestamp in ms), or string (e.g., '2023-05-05').")
      }),
      outputSchema: z.object({
        result: z.any().describe("A valid JavaScript Date object")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ dateInput }) => {
        const result = utils.getDateTimeObject(dateInput);
        return { content: [{ type: "text", text: JSON.stringify({ result: result.toISOString() }) }] };
      }
    },
    dateTimeObject: {
      urlName: "date-time-object",
      title: "Date Time Object Detailed",
      description: "Extracts detailed components of a date and time, providing various helper methods. Returns an object with day, month, year, date, time, getCurrentTime (function), getCurrentDate (function), fullDate, and fullDateTime properties.",
      inputSchema: z.object({
        date: z.string().optional().describe("The input date. Can be a Date object, string, or number.")
      }),
      outputSchema: z.object({
        result: z.object({
          day: z.string().describe("Full day name (e.g., 'Friday')"),
          month: z.string().describe("Full month name (e.g., 'May')"),
          year: z.number().describe("The year (e.g., 2023)"),
          date: z.number().describe("The day of the month (e.g., 5)"),
          time: z.string().describe("Current time in 12-hour format (e.g., '03:30:45 PM')")
        })
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ date }) => {
        const result = utils.dateTimeObject(date);
        return { content: [{ type: "text", text: JSON.stringify({ result: { day: result.day, month: result.month, year: result.year, date: result.date, time: result.time } }) }] };
      }
    },
    getTimeElapsed: {
      urlName: "get-time-elapsed",
      title: "Get Time Elapsed",
      description: "Calculates the time difference between two timestamps (in milliseconds) and returns a human-readable summary with detailed breakdown and moments passed.",
      inputSchema: z.object({
        time1: z.number().describe("First timestamp in milliseconds"),
        time2: z.number().describe("Second timestamp in milliseconds")
      }),
      outputSchema: z.object({
        result: z.object({
          timeElapsed: z.string().describe("Detailed breakdown (e.g., '1 hours, 30 minutes, and 45.5 seconds')"),
          momentsPassed: z.string().describe("Human-readable summary (e.g., '1 hour has passed.')")
        })
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ time1, time2 }) => {
        const result = utils.getTimeElapsed(time1, time2);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    createZuluStartDate: {
      urlName: "create-zulu-start-date",
      title: "Create Zulu Start Date",
      description: "Reinterprets the local time components (year, month, day, hour, minute, second, ms) of the input date as UTC (Zulu) time, i.e. the same wall-clock time with a +00:00 offset.",
      inputSchema: z.object({
        date: z.string().describe("The local date object (Date)")
      }),
      outputSchema: z.object({
        result: z.any().describe("A new Date object set to UTC +00:00")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ date }) => {
        const result = utils.createZuluStartDate(new Date(date));
        return { content: [{ type: "text", text: JSON.stringify({ result: result.toISOString() }) }] };
      }
    },
    getOffsetMinutesForTimezone: {
      urlName: "get-offset-minutes-for-timezone",
      title: "Get Timezone Offset Minutes",
      description: "Calculates the timezone offset in minutes relative to UTC for a given IANA timezone identifier (e.g., 'UTC', 'America/New_York').",
      inputSchema: z.object({
        timeZone: z.string().describe("The IANA timezone identifier (e.g., 'UTC', 'America/New_York')")
      }),
      outputSchema: z.object({
        result: z.number().describe("The offset in minutes (e.g., 0 for UTC, -300 for EST)")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ timeZone }) => {
        const result = utils.getOffsetMinutesForTimezone(timeZone);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    toISOZeroOffset: {
      urlName: "to-iso-zero-offset",
      title: "To ISO Zero Offset",
      description: "Converts a local date/time to an ISO string with a zero offset (+00:00) adjusted for the specified timezone. Useful for normalizing local times to a specific business time zone before converting to UTC.",
      inputSchema: z.object({
        input: z.string().describe("The date to convert. Can be a Date object or string."),
        tz: z.string().describe("The target timezone (e.g., 'Europe/Dublin')")
      }),
      outputSchema: z.object({
        result: z.string().nullable().describe("ISO formatted string ending in +00:00 (e.g., '2023-05-05T10:00:00.000+00:00'). Returns null if input is invalid.")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ input, tz }) => {
        const result = utils.toISOZeroOffset(input, tz);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getHourlyDuration: {
      urlName: "get-hourly-duration",
      title: "Get Hourly Duration",
      description: "Breaks down a total number of minutes into hours and remaining minutes.",
      inputSchema: z.object({
        numOfMinutes: z.number().describe("Total minutes")
      }),
      outputSchema: z.object({
        result: z.object({
          hours: z.number().describe("Whole hours"),
          minutes: z.number().describe("Remaining minutes")
        })
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ numOfMinutes }) => {
        const result = utils.getHourlyDuration(numOfMinutes);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getDurationInMinutes: {
      urlName: "get-duration-in-minutes",
      title: "Get Duration In Minutes",
      description: "Calculates the duration in minutes between two date objects. Can return negative if dateObj1 is before dateObj2.",
      inputSchema: z.object({
        dateObj1: z.string().describe("End date (Date)"),
        dateObj2: z.string().describe("Start date (Date)")
      }),
      outputSchema: z.object({
        result: z.number().describe("The difference in minutes. Can be negative.")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ dateObj1, dateObj2 }) => {
        const result = utils.getDurationInMinutes(new Date(dateObj1), new Date(dateObj2));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    localDateToSelectedTimeZone: {
      urlName: "local-date-to-selected-time-zone",
      title: "Local Date To Selected Time Zone",
      description: "Converts a date from the local system timezone to a selected target IANA timezone.",
      inputSchema: z.object({
        date: z.string().describe("The date in local time (Date)"),
        selectedTimeZone: z.string().describe("The target IANA timezone")
      }),
      outputSchema: z.object({
        result: z.any().describe("A new Date object representing the time in the selected timezone")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ date, selectedTimeZone }) => {
        const result = utils.localDateToSelectedTimeZone(new Date(date), selectedTimeZone);
        return { content: [{ type: "text", text: JSON.stringify({ result: result.toISOString() }) }] };
      }
    },
    getFormattedTime: {
      urlName: "get-formatted-time",
      title: "Get Formatted Time",
      description: "Formats a date object into a 12-hour time string with AM/PM (e.g., '03:05 PM'). Handles midnight (12 AM) and noon (12 PM) correctly.",
      inputSchema: z.object({
        date: z.string().describe("The date object (Date)")
      }),
      outputSchema: z.object({
        result: z.string().describe("Formatted time string (e.g., '03:05 PM')")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ date }) => {
        const result = utils.getFormattedTime(new Date(date));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getIsoFormattedTime: {
      urlName: "get-iso-formatted-time",
      title: "Get ISO Formatted Time",
      description: "Formats individual time components into an ISO-like time string with zero-padding (e.g., '01:05:09').",
      inputSchema: z.object({
        hours: z.number().describe("Hour (0-23)"),
        minutes: z.number().describe("Minute (0-59)"),
        seconds: z.number().describe("Second (0-59)")
      }),
      outputSchema: z.object({
        result: z.string().describe("ISO formatted time (e.g., '01:05:09')")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ hours, minutes, seconds }) => {
        const result = utils.getIsoFormattedTime(hours, minutes, seconds);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    fixTimeStr: {
      urlName: "fix-time-str",
      title: "Fix Time String",
      description: "Normalizes a time string that might be missing spaces or zero-padding. Converts formats like '3:05PM' to '03:05 PM'.",
      inputSchema: z.object({
        timeStr: z.string().describe("Raw time string (e.g., '3:05PM' or '15:30 PM')")
      }),
      outputSchema: z.object({
        result: z.string().describe("Normalized time string (e.g., '03:05 PM')")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ timeStr }) => {
        const result = utils.fixTimeStr(timeStr);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getCurrentMonthByIndex: {
      urlName: "get-current-month-by-index",
      title: "Get Current Month By Index",
      description: "Returns the full name of a month based on its 0-indexed integer (0 = January, 11 = December).",
      inputSchema: z.object({
        monthIndex: z.number().describe("Month index (0 = January, 11 = December)")
      }),
      outputSchema: z.object({
        result: z.string().describe("Full month name (e.g., 'May'). Returns 'January' for invalid indices.")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ monthIndex }) => {
        const result = utils.getCurrentMonthByIndex(monthIndex);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getNextMonth: {
      urlName: "get-next-month",
      title: "Get Next Month",
      description: "Returns a Date object representing the 1st day of the next month. Handles year rollover (e.g., December -> January of next year).",
      inputSchema: z.object({
        date: z.string().describe("The reference date (Date)")
      }),
      outputSchema: z.object({
        result: z.any().describe("Date object for the first day of the next month")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ date }) => {
        const result = utils.getNextMonth(new Date(date));
        return { content: [{ type: "text", text: JSON.stringify({ result: result.toISOString() }) }] };
      }
    },
    getPrevMonth: {
      urlName: "get-prev-month",
      title: "Get Previous Month",
      description: "Returns a Date object representing a day in the previous month. Attempts to keep the same day number, clamping to the last day of the previous month if necessary (e.g., Jan 31 -> Feb 28).",
      inputSchema: z.object({
        date: z.string().describe("The reference date (Date)")
      }),
      metadata : {
        group : "date-utillities",
      },
      outputSchema: z.object({
        result: z.any().describe("Date object for the previous month")
      }),
      handler: async ({ date }) => {
        const result = utils.getPrevMonth(new Date(date));
        return { content: [{ type: "text", text: JSON.stringify({ result: result.toISOString() }) }] };
      }
    },
    getNumberOfDaysOfMonth: {
      urlName: "get-number-of-days-in-month",
      title: "Get Number Of Days In Month",
      description: "Calculates the number of days in the month of the given date (handles leap years).",
      inputSchema: z.object({
        date: z.string().describe("Any date in the month of interest (Date)")
      }),
      metadata : {
        group : "date-utillities",
      },
      outputSchema: z.object({
        result: z.number().describe("Number of days (e.g., 28, 30, 31)")
      }),
      handler: async ({ date }) => {
        const result = utils.getNumberOfDaysOfMonth(new Date(date));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getFormattedDateStr: {
      urlName: "get-formatted-date-str",
      title: "Get Formatted Date String",
      description: "Formats a date object into a readable string format like 'May 5, 2023'.",
      inputSchema: z.object({
        date: z.string().describe("The date object (Date)")
      }),
      metadata : {
        group : "date-utillities",
      },
      outputSchema: z.object({
        result: z.string().describe("Formatted date string (e.g., 'May 5, 2023')")
      }),
      handler: async ({ date }) => {
        const result = utils.getFormattedDateStr(new Date(date));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    toLocalBusinessTimeZone: {
      urlName: "to-local-business-time-zone",
      title: "To Local Business Time Zone",
      description: "Converts a UTC date object to the local business time zone specified by an IANA timezone identifier.",
      inputSchema: z.object({
        date: z.string().describe("A date object, typically UTC (Date)"),
        businessTimeZone: z.string().describe("The target IANA timezone")
      }),
      metadata : {
        group : "date-utillities",
      },
      outputSchema: z.object({
        result: z.any().describe("The date adjusted to the business timezone")
      }),
      handler: async ({ date, businessTimeZone }) => {
        const result = utils.toLocalBusinessTimeZone(new Date(date), businessTimeZone);
        return { content: [{ type: "text", text: JSON.stringify({ result: result.toISOString() }) }] };
      }
    },
    createTzScheduleObject: {
      urlName: "create-tz-schedule-object",
      title: "Create Timezone Schedule Object",
      description: "Creates a comprehensive object representing a scheduled time in a specific business timezone, converting it to ISO formats. Core method for timezone-aware scheduling.",
      inputSchema: z.object({
        scheduledDate: z.string().describe("The date part of the schedule. Can be a string (e.g., '2023-05-05') or Date object."),
        timeOfDay: z.string().describe("The time part (e.g., '10:00:00' or '10:00:00 AM')"),
        timeZone: z.string().describe("The business IANA timezone (e.g., 'Europe/Dublin')")
      }),
      outputSchema: z.object({
        result: z.object({
          lbtzDateObj: z.any().describe("Date object in the business timezone"),
          isoStringFullDate: z.string().describe("Full ISO string (e.g., '2023-05-05T02:00:00.000Z')"),
          month: z.number().describe("Month index (0-11)"),
          date: z.number().describe("Day of month"),
          year: z.number().describe("Year"),
          hours: z.number().describe("Hour (0-23)"),
          minutes: z.number().describe("Minute"),
          seconds: z.number().describe("Second"),
          isoStringDate: z.string().describe("ISO date string (e.g., '2023-05-05')"),
          isoStringTime: z.string().describe("ISO time string (e.g., '10:00:00.000')"),
          formattedDate: z.string().describe("Readable date (e.g., 'May 5, 2023')")
        })
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ scheduledDate, timeOfDay, timeZone }) => {
        const result = utils.createTzScheduleObject(scheduledDate, timeOfDay, timeZone);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getISOFormattedDate: {
      urlName: "get-iso-formatted-date",
      title: "Get ISO Formatted Date",
      description: "Formats a date object into an ISO-like date string in YYYY-MM-DD format (e.g., '2023-05-05').",
      inputSchema: z.object({
        date: z.string().describe("The date object (Date)")
      }),
      outputSchema: z.object({
        result: z.string().describe("ISO date string in YYYY-MM-DD format")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ date }) => {
        const result = utils.getISOFormattedDate(new Date(date));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    createDateRangeObject: {
      urlName: "create-date-range-object",
      title: "Create Date Range Object",
      description: "Creates an object representing a date range with formatted start/end dates and next month date object.",
      inputSchema: z.object({
        date: z.string().describe("Start date (Date)"),
        lastDate: z.string().nullable().optional().describe("End date. If null, uses the first day of the next month.")
      }),
      outputSchema: z.object({
        result: z.object({
          nextMonthDateObject: z.any().describe("The first day of the month after the start date"),
          formattedStartDate: z.string().describe("ISO start date"),
          formattedEndDate: z.string().describe("ISO end date")
        }).describe("Date range object (start day is exclusive: ranges begin the day after the given start date)")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ date, lastDate }) => {
        const result = utils.createDateRangeObject(new Date(date), lastDate ? new Date(lastDate) : null);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    checkDateFlow: {
      urlName: "check-date-flow",
      title: "Check Date Flow",
      description: "Determines if the date range is moving forward in time or backward. Returns 'forward' if start is before end, 'backward' otherwise.",
      inputSchema: z.object({
        startDate: z.string().describe("Start of range. Can be a Date object or string."),
        endDate: z.string().describe("End of range. Can be a Date object or string.")
      }),
      outputSchema: z.object({
        result: z.enum(["forward", "backward"]).describe("'forward' if start is before end, 'backward' otherwise")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ startDate, endDate }) => {
        const result = utils.checkDateFlow(startDate, endDate);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getForwardDateRangeObjects: {
      urlName: "get-forward-date-range-objects",
      title: "Get Forward Date Range Objects",
      description: "Generates an array of date range objects covering the period from start to end, month by month (forward direction).",
      inputSchema: z.object({
        startDate: z.string().describe("Start of range. Can be a Date object or string."),
        endDate: z.string().describe("End of range. Can be a Date object or string.")
      }),
      outputSchema: z.object({
        result: z.array(z.any()).describe("Array of date range objects")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: async ({ startDate, endDate }) => {
        const result = utils.getForwardDateRangeObjects(new Date(startDate), new Date(endDate));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getBackwardDateRangeObjects: {
      urlName: "get-backward-date-range-objects",
      title: "Get Backward Date Range Objects",
      description: "Generates an array of date range objects for a backward time range (from later date to earlier date), reversed.",
      inputSchema: z.object({
        startDate: z.string().describe("The later date."),
        endDate: z.string().describe("The earlier date.")
      }),
      outputSchema: z.object({
        result: z.array(z.any()).describe("Array of date range objects, reversed")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: ({ startDate, endDate }) => {
        const result = utils.getBackwardDateRangeObjects(new Date(startDate), new Date(endDate));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getDateRangeObjects: {
      urlName: "get-date-range-objects",
      title: "Get Date Range Objects",
      description: "Automatically determines the direction of the date range and returns the appropriate array of range objects (forward or backward).",
      inputSchema: z.object({
        startDate: z.string().describe("Start date."),
        endDate: z.string().describe("End date.")
      }),
      outputSchema: z.object({
        result: z.array(z.any()).describe("Array of date range objects")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: ({ startDate, endDate }) => {
        const result = utils.getDateRangeObjects(new Date(startDate), new Date(endDate));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getDateRangeObjectsWithIsoZeroOffset: {
      urlName: "get-date-range-objects-with-iso-zero-offset",
      title: "Get Date Range Objects With ISO Zero Offset",
      description: "Similar to getDateRangeObjects, but adds ISO zero-offset strings (+00:00) for the start and end of each range in the specified timezone.",
      inputSchema: z.object({
        startDate: z.string().describe("Start of range."),
        endDate: z.string().describe("End of range."),
        timeZone: z.string().describe("Target timezone for offset calculation")
      }),
      outputSchema: z.object({
        result: z.array(z.any()).describe("Each object includes ztzStartDate and ztzEndDate (ISO strings with +00:00)")
      }),
      metadata : {
        group : "date-utillities",
      },
      handler: ({ startDate, endDate, timeZone }) => {
        const result = utils.getDateRangeObjectsWithIsoZeroOffset(new Date(startDate), new Date(endDate), timeZone);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    // FILE-SYSTEM
    getUserAllowedPathsByPermissionType: {
      urlName: "get-user-allowed-paths-by-permission-type",
      title: "Get User Allowed Paths By Permission Type",
      description: "Returns an array of all allowed paths that grant the specified permission type (read, write, delete, execute).",
      inputSchema: z.object({
        permissionType: z.string().describe("The type of permission to filter by (e.g., 'read', 'write', 'delete', 'execute')")
      }),
      outputSchema: z.object({
        result: z.array(z.any()).describe("Array of permission objects with the requested permission set to true")
      }),
      metadata : {
        group : "fs-utillities",
      },
      handler: async ({ permissionType }) => {
        const result = utils.getUserAllowedPathsByPermissionType(permissionType);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getUserAllowedPaths: {
      urlName: "get-user-allowed-paths",
      title: "Get User Allowed Paths",
      description: "Returns an array of all allowed paths configured for the user. Each object contains path, read, write, delete, and execute properties.",
      inputSchema: z.object({}),
      outputSchema: z.object({
        result: z.array(z.any()).describe("Array of permission objects")
      }),
      metadata : {
        group : "fs-utillities",
      },
      handler: async () => {
        const result = utils.getUserAllowedPaths();
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getUserFsPermission: {
      urlName: "get-user-fs-permission",
      title: "Get User File System Permission",
      description: "Determines if a specific path falls within any of the user's allowed paths and returns the permissions for that path.",
      inputSchema: z.object({
        dirPath: z.string().describe("The file or directory path to check")
      }),
      outputSchema: z.object({
        result: z.any().nullable().describe("The permission object for the containing allowed path, or undefined if not found")
      }),
      metadata : {
        group : "fs-utillities",
      },
      handler: async ({ dirPath }) => {
        const result = utils.getUserFsPermission(dirPath);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    checkDirPathPermissions: {
      urlName: "check-dir-path-permissions",
      title: "Check Directory Path Permissions",
      description: "A convenience function to check if a specific path has a specific permission (read, write, delete, execute). Returns true if allowed and has permission, false otherwise.",
      inputSchema: z.object({
        dirPath: z.string().describe("The file or directory path to check"),
        permissionType: z.string().describe("The permission to check (e.g., 'read', 'write')")
      }),
      outputSchema: z.object({
        result: z.boolean().describe("true if path is allowed and has permission; false otherwise")
      }),
      metadata : {
        group : "fs-utillities",
      },
      handler: async ({ dirPath, permissionType }) => {
        const result = utils.checkDirPathPermissions(dirPath, permissionType);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    baseName: {
      urlName: "base-name",
      title: "Get Base Name",
      description: "Returns the last portion of a path, similar to path.basename. Checks read permission if file/directory exists in filesystem.",
      inputSchema: z.object({
        fileName: z.string().describe("The path to process"),
        suffix: z.string().optional().describe("Optional suffix to remove")
      }),
      outputSchema: z.object({
        result: z.string().describe("The base name of the file")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ fileName, suffix }) => {
        const result = utils.baseName(fileName, suffix);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    fileExists: {
      urlName: "file-exists",
      title: "File Exists",
      description: "Checks if a file or directory exists at the given path. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to check")
      }),
      outputSchema: z.object({
        result: z.boolean().describe("true if it exists, false if it does not")
      }),
      metadata : {
        group : "fs-utillities",
      },
      handler: async ({ path }) => {
        const result = utils.fileExists(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    isFile: {
      urlName: "is-file",
      title: "Is File",
      description: "Checks if the given path is a file. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to check")
      }),
      outputSchema: z.object({
        result: z.boolean().describe("true if it is a file, false otherwise")
      }),
      metadata : {
        group : "fs-utillities",
      },
      handler: async ({ path }) => {
        const result = utils.isFile(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    isDirectory: {
      urlName: "is-directory",
      title: "Is Directory",
      description: "Checks if the given path is a directory. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to check")
      }),
      outputSchema: z.object({
        result: z.boolean().describe("true if it is a directory, false otherwise")
      }),
      metadata : {
        group : "fs-utillities",
      },
      handler: async ({ path }) => {
        const result = utils.isDirectory(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getParentDir: {
      urlName: "get-parent-dir",
      title: "Get Parent Directory",
      description: "Returns the parent directory of the given file path. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The file path")
      }),
      outputSchema: z.object({
        result: z.string().nullable().describe("The parent directory path, or null if root")
      }),
      metadata : {
        group : "fs-utillities",
      },
      handler: async ({ path }) => {
        const result = utils.getParentDir(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getFileExt: {
      urlName: "get-file-ext",
      title: "Get File Extension",
      description: "Returns the file extension of the given path (including the dot, e.g., '.txt').",
      inputSchema: z.object({
        path: z.string().describe("The file path")
      }),
      outputSchema: z.object({
        result: z.string().describe("The file extension (e.g., '.txt')")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path }) => {
        const result = utils.getFileExt(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    readdir: {
      urlName: "readdir",
      title: "Read Directory (Async)",
      description: "Asynchronously reads the contents of a directory. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the directory"),
        encoding: z.string().optional().default("utf8").describe("File encoding (default: 'utf8')")
      }),
      outputSchema: z.object({
        result: z.object({
          status: z.string().describe("'success' or 'failed'"),
          result: z.boolean().describe("true on success"),
          message: z.string().describe("Status message"),
          data: z.array(z.string()).optional().describe("Array of filenames on success")
        })
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ path, encoding }) => {
        const result = await utils.readdir(path, { encoding: encoding || "utf8" });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    readdirSync: {
      urlName: "readdir-sync",
      title: "Read Directory (Sync)",
      description: "Synchronously reads the contents of a directory. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the directory"),
        encoding: z.string().optional().default("utf8").describe("File encoding (default: 'utf8')")
      }),
      outputSchema: z.object({
        result: z.object({
          status: z.string(),
          result: z.boolean(),
          message: z.string(),
          data: z.array(z.string()).optional()
        })
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ path, encoding }) => {
        const result = utils.readdirSync(path, { encoding: encoding || "utf8" });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      },
      isSync: true,
    },
    mkdir: {
      urlName: "mkdir",
      title: "Make Directory (Async)",
      description: "Asynchronously creates a directory. Requires write permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the new directory"),
        recursive: z.boolean().optional().default(true).describe("Create parent directories if needed")
      }),
      outputSchema: z.object({
        result: z.object({
          status: z.string(),
          result: z.boolean(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ path, recursive }) => {
        const result = await utils.mkdir(path, { recursive: recursive !== undefined ? recursive : true });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    mkdirSync: {
      urlName: "mkdir-sync",
      title: "Make Directory (Sync)",
      description: "Synchronously creates a directory. Requires write permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the new directory"),
        recursive: z.boolean().optional().default(true).describe("Create parent directories if needed")
      }),
      outputSchema: z.object({
        result: z.object({
          status: z.string(),
          result: z.boolean(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ path, recursive }) => {
        const result = utils.mkdirSync(path, { recursive: recursive !== undefined ? recursive : true });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      },
      isSync: true,
    },
    deleteDir: {
      urlName: "delete-dir",
      title: "Delete Directory (Async)",
      description: "Asynchronously deletes a directory. Requires delete permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the directory to delete"),
        recursive: z.boolean().optional().default(true).describe("Delete recursively")
      }),
      outputSchema: z.object({
        result: z.object({
          status: z.string(),
          result: z.boolean(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ path, recursive }) => {
        const result = await utils.deleteDir(path, { recursive: recursive !== undefined ? recursive : true });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    deleteDirSync: {
      urlName: "delete-dir-sync",
      title: "Delete Directory (Sync)",
      description: "Synchronously deletes a directory. Requires delete permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the directory to delete"),
        recursive: z.boolean().optional().default(true).describe("Delete recursively")
      }),
      outputSchema: z.object({
        result: z.object({
          status: z.string(),
          result: z.boolean(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ path, recursive }) => {
        const result = utils.deleteDirSync(path, { recursive: recursive !== undefined ? recursive : true });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      },
      isSync: true,
    },
    readFile: {
      urlName: "read-file",
      title: "Read File (Async)",
      description: "Asynchronously reads the content of a file. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the file"),
        encoding: z.string().optional().default("utf8").describe("File encoding (default: 'utf8')")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      outputSchema: z.object({
        result: z.object({
          result: z.boolean(),
          status: z.string(),
          message: z.string(),
          data: z.any().describe("File content (string or Buffer)")
        })
      }),
      handler: async ({ path, encoding }) => {
        const result = await utils.readFile(path, { encoding: encoding || "utf8" });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    readFileSync: {
      urlName: "read-file-sync",
      title: "Read File (Sync)",
      description: "Synchronously reads the content of a file. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the file"),
        encoding: z.string().optional().default("utf8").describe("File encoding (default: 'utf8')")
      }),
      outputSchema: z.object({
        result: z.object({
          result: z.boolean(),
          status: z.string(),
          message: z.string(),
          data: z.any().describe("File content (string or Buffer)")
        })
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, encoding }) => {
        const result = utils.readFileSync(path, { encoding: encoding || "utf8" });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      },
      isSync: true,
    },
    writeFile: {
      urlName: "write-file",
      title: "Write File (Async)",
      description: "Asynchronously writes data to a file. Requires write permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the file"),
        content: z.string().describe("The data to write (string)"),
        encoding: z.string().optional().default("utf8").describe("File encoding (default: 'utf8')")
      }),
      outputSchema: z.object({
        result: z.object({
          result: z.boolean(),
          status: z.string(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, content, encoding }) => {
        const result = await utils.writeFile(path, content, { encoding: encoding || "utf8" });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    writeFileSync: {
      urlName: "write-file-sync",
      title: "Write File (Sync)",
      description: "Synchronously writes data to a file. Requires write permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the file"),
        content: z.string().describe("The data to write (string)"),
        encoding: z.string().optional().default("utf8").describe("File encoding (default: 'utf8')")
      }),
      outputSchema: z.object({
        result: z.object({
          result: z.boolean(),
          status: z.string(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, content, encoding }) => {
        const result = utils.writeFileSync(path, content, { encoding: encoding || "utf8" });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      },
      isSync: true,
    },
    deleteFile: {
      urlName: "delete-file",
      title: "Delete File (Async)",
      description: "Asynchronously deletes a file. Requires delete permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the file")
      }),
      outputSchema: z.object({
        result: z.object({
          status: z.string(),
          result: z.boolean(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path }) => {
        const result = await utils.deleteFile(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    deleteFileSync: {
      urlName: "delete-file-sync",
      title: "Delete File (Sync)",
      description: "Synchronously deletes a file. Requires delete permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the file")
      }),
      outputSchema: z.object({
        result: z.object({
          result: z.boolean(),
          status: z.string(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path }) => {
        const result = utils.deleteFileSync(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      },
      isSync: true,
    },
    getFileSize: {
      urlName: "get-file-size",
      title: "Get File Size",
      description: "Asynchronously gets the size of a file in bytes. Requires read permission on the path. Returns false if file does not exist.",
      inputSchema: z.object({
        path: z.string().describe("The path to the file")
      }),
      outputSchema: z.object({
        result: z.union([z.number(), z.boolean()]).describe("Size in bytes, or false if file does not exist")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path }) => {
        const result = await utils.getFileSize(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    isFileEmpty: {
      urlName: "is-file-empty",
      title: "Is File Empty (Async)",
      description: "Asynchronously checks if a file is empty. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the file"),
        encoding: z.string().optional().default("utf8").describe("File encoding (default: 'utf8')")
      }),
      outputSchema: z.object({
        result: z.boolean().describe("true if the file is empty, false if it has content")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, encoding }) => {
        const result = await utils.isFileEmpty(path, { encoding: encoding || "utf8" });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    isFileEmptySync: {
      urlName: "is-file-empty-sync",
      title: "Is File Empty (Sync)",
      description: "Synchronously checks if a file is empty. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the file"),
        encoding: z.string().optional().default("utf8").describe("File encoding (default: 'utf8')")
      }),
      outputSchema: z.object({
        result: z.boolean().describe("true if the file is empty, false if it has content")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, encoding }) => {
        const result = utils.isFileEmptySync(path, { encoding: encoding || "utf8" });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      },
      isSync: true,
    },
    getFileObject:  {
      urlName: "get-file-object",
      title: "Get File Object",
      description: "Get the properties of a file or directory. the name, fileType, parentDir, path and includedFiles -- if it is a directory.",
      inputSchema: z.object({
        path: z.string().describe("The path to the file"),
        encoding: z.string().optional().default("utf8").describe("File encoding (default: 'utf8')")
      }),
      outputSchema: z.object({
        result: z.object({
          name: z.string().describe("File name (extension stripped for files)"),
          parentDir: z.string().describe("Parent directory path"),
          fileType: z.string().describe("'directory' for directories, otherwise the file extension (e.g., '.png')"),
          path: z.string().describe("The full path"),
          includedFiles: z.array(z.any()).optional().describe("Recursive contents, only present for directories")
        }).describe("An object with properties like the name, fileType, parentDir, path and includedFiles -- if it is a directory.")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: ({ path }) => {
        const result = utils.getFileObject(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    isDirectoryEmpty: {
      urlName: "is-directory-empty",
      title: "Is Directory Empty (Async)",
      description: "Asynchronously checks if a directory is empty. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the directory")
      }),
      outputSchema: z.object({
        result: z.boolean().describe("true if the directory is empty, false otherwise")
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ path }) => {
        const result = await utils.isDirectoryEmpty(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    isDirectoryEmptySync: {
      urlName: "is-directory-empty-sync",
      title: "Is Directory Empty (Sync)",
      description: "Synchronously checks if a directory is empty. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the directory")
      }),
      outputSchema: z.object({
        result: z.boolean().describe("true if the directory is empty, false otherwise")
      }),
      metadata : {
        group : "fsdirectory-utillities",
      },
      handler: async ({ path }) => {
        const result = utils.isDirectoryEmptySync(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      },
      isSync: true,
    },
    getAllFilesFromDirectory: {
      urlName: "get-all-files-from-directory",
      title: "Get All Files From Directory (Async)",
      description: "Asynchronously retrieves a list of files in a directory, optionally filtered by extension. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the directory"),
        extension: z.string().optional().describe("Optional extension filter (e.g., '.txt')")
      }),
      outputSchema: z.object({
        result: z.array(z.string()).describe("Array of filenames (not full paths)")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, extension }) => {
        const result = await utils.getAllFilesFromDirectory(path, extension);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getAllFilesFromDirectorySync: {
      urlName: "get-all-files-from-directory-sync",
      title: "Get All Files From Directory (Sync)",
      description: "Synchronously retrieves a list of files in a directory, optionally filtered by extension. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the directory"),
        extension: z.string().optional().describe("Optional extension filter (e.g., '.txt')")
      }),
      outputSchema: z.object({
        result: z.array(z.string()).describe("Array of filenames (not full paths)")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, extension }) => {
        const result = utils.getAllFilesFromDirectorySync(path, extension);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      },
      isSync: true,
    },
    getAllDirsFromDirectory: {
      urlName: "get-all-dirs-from-directory",
      title: "Get All Dirs From Directory (Async)",
      description: "Asynchronously retrieves a list of subdirectories in a directory. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the directory")
      }),
      outputSchema: z.object({
        result: z.array(z.string()).describe("Array of subdirectory names")
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ path }) => {
        const result = await utils.getAllDirsFromDirectory(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getAllDirsFromDirectorySync: {
      urlName: "get-all-dirs-from-directory-sync",
      title: "Get All Dirs From Directory (Sync)",
      description: "Synchronously retrieves a list of subdirectories in a directory. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the directory")
      }),
      outputSchema: z.object({
        result: z.array(z.string()).describe("Array of subdirectory names")
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ path }) => {
        const result = utils.getAllDirsFromDirectorySync(path);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      },
      isSync: true,
    },
    getAllFilesRecursively: {
      urlName: "get-all-files-recursively",
      title: "Get All Files Recursively (Async)",
      description: "Asynchronously retrieves all files in a directory tree. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The root directory"),
        excludedFolders: z.array(z.string()).optional().describe("Names of folders to skip")
      }),
      outputSchema: z.object({
        result: z.array(z.any()).describe("Array of file objects with name, parentDir, fileType, path, and includedFiles (if directory)")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, excludedFolders }, extra) => {
        const result = await utils.getAllFilesRecursively(path, excludedFolders, progressReporterFor(extra, { label: "scanned" }));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getAllFilesRecursivelySync: {
      urlName: "get-all-files-recursively-sync",
      title: "Get All Files Recursively (Sync)",
      description: "Synchronously retrieves all files in a directory tree. Requires read permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The root directory"),
        excludedFolders: z.array(z.string()).optional().describe("Names of folders to skip")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      outputSchema: z.object({
        result: z.array(z.any()).describe("Array of file objects with name, parentDir, fileType, path, and includedFiles (if directory)")
      }),
      handler: async ({ path, excludedFolders }) => {
        const result = utils.getAllFilesRecursivelySync(path, excludedFolders);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      },
      isSync: true,
    },
    getMimeType: {
      urlName: "get-mime-type",
      title: "Get MIME Type",
      description: "Gets the MIME type for a file based on its extension.",
      inputSchema: z.object({
        file: z.string().describe("The file path or filename")
      }),
      outputSchema: z.object({
        result: z.string().describe("The MIME type (e.g., 'image/png')")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ file }) => {
        const result = utils.getMimeType(file);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getFileExtensionsByMimeType: {
      urlName: "get-file-extensions-by-mime-type",
      title: "Get File Extensions By MIME Type",
      description: "Gets all file extensions associated with a specific MIME type.",
      inputSchema: z.object({
        mimeType: z.string().describe("The MIME type (e.g., 'image/png')")
      }),
      outputSchema: z.object({
        result: z.array(z.string()).describe("Array of file extensions")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ mimeType }) => {
        const result = utils.getFileExtensionsByMimeType(mimeType);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getSpecifiedExt: {
      urlName: "get-specified-ext",
      title: "Get Specified Extension",
      description: "Finds the first extension from a list that appears in the URL or filename.",
      inputSchema: z.object({
        url: z.string().describe("The URL or filename"),
        fileExtensions: z.array(z.string()).describe("List of extensions to check (e.g., ['.txt', '.jpg'])")
      }),
      outputSchema: z.object({
        result: z.string().describe("The first matching extension found in the URL")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ url, fileExtensions }) => {
        const result = utils.getSpecifiedExt(url, fileExtensions);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    createDirPath: {
      urlName: "create-dir-path",
      title: "Create Directory Path",
      description: "Asynchronously creates a directory path if it does not exist. Requires write permission on the path.",
      inputSchema: z.object({
        pathParts: z.array(z.string()).describe("Array of path parts to join and create (e.g., ['root', 'subfolder', 'file'])")
      }),
      outputSchema: z.object({
        result: z.string().describe("The created directory path")
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ pathParts }) => {
        const result = await utils.createDirPath(...pathParts);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    deleteAllFilesInDirPath: {
      urlName: "delete-all-files-in-dir-path",
      title: "Delete All Files In Directory (Async)",
      description: "Asynchronously deletes all files in a directory, optionally recursing into subdirectories. Requires delete permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The root directory"),
        recursive: z.boolean().optional().default(false).describe("Delete files in subdirectories too (default: false)")
      }),
      outputSchema: z.object({
        result: z.object({
          status: z.string(),
          result: z.boolean(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, recursive }, extra) => {
        const result = await utils.deleteAllFilesInDirPath(path, recursive, progressReporterFor(extra, { label: "files deleted" }));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    deleteAllDirsInDirPath: {
      urlName: "delete-all-dirs-in-dir-path",
      title: "Delete All Directories In Directory (Async)",
      description: "Asynchronously deletes all subdirectories in a directory. Requires delete permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The root directory")
      }),
      outputSchema: z.object({
        result: z.object({
          status: z.string(),
          result: z.boolean(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ path }, extra) => {
        const result = await utils.deleteAllDirsInDirPath(path, { recursive: true }, progressReporterFor(extra, { label: "dirs deleted" }));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    deleteAllInDirPath: {
      urlName: "delete-all-in-dir-path",
      title: "Delete All In Directory (Async)",
      description: "Asynchronously deletes all files and directories inside a directory. Requires delete permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The root directory")
      }),
      outputSchema: z.object({
        result: z.object({
          result: z.boolean(),
          status: z.string(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ path }, extra) => {
        const result = await utils.deleteAllInDirPath(path, progressReporterFor(extra, { label: "entries deleted" }));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    deleteAllEmptyFilesInDirectory: {
      urlName: "delete-all-empty-files-in-directory",
      title: "Delete All Empty Files In Directory (Async)",
      description: "Asynchronously deletes all empty files in a directory, optionally recursing. Requires delete permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The root directory"),
        recursive: z.boolean().optional().default(false).describe("Delete empty files in subdirectories too (default: false)")
      }),
      outputSchema: z.object({
        result: z.object({
          status: z.string(),
          result: z.boolean(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, recursive }, extra) => {
        const result = await utils.deleteAllEmptyFilesInDirectory(path, recursive, progressReporterFor(extra, { label: "empty files deleted" }));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    deleteAllEmptyDirsInDirectory: {
      urlName: "delete-all-empty-dirs-in-directory",
      title: "Delete All Empty Directories In Directory (Async)",
      description: "Asynchronously deletes all empty directories in a directory, optionally recursing. Requires delete permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The root directory"),
        recursive: z.boolean().optional().default(false).describe("Delete empty directories in subdirectories too (default: false)")
      }),
      outputSchema: z.object({
        result: z.object({
          status: z.string(),
          result: z.boolean(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ path, recursive }) => {
        const result = await utils.deleteAllEmptyDirsInDirectory(path, recursive);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    mimeTypes: {
      urlName: "mime-types",
      title: "MIME Types Map",
      description: "A constant object mapping file extensions to their MIME types (e.g., 'jpg' -> 'image/jpeg').",
      inputSchema: z.object({}),
      outputSchema: z.object({
        result: z.record(z.string()).describe("Object mapping file extensions to MIME types")
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async () => {
        const result = utils.mimeTypes;
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getAppDataDirPath: {
      urlName: "get-app-data-dir-path",
      title: "Get Application Data Directory Path",
      description: "Returns the platform-specific path for application data storage (e.g., %APPDATA% on Windows, ~/.config on Linux).",
      inputSchema: z.object({}),
      outputSchema: z.object({
        result: z.string().describe("The application data directory path")
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async () => {
        const result = utils.getAppDataDirPath();
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    // GENERAL
    generateUuid: {
      urlName: "generate-uuid",
      title: "Generate UUID",
      description: "Generates a unique identifier. Default algorithm 'rfc4122' is a crypto-random UUIDv4 via crypto.randomUUID() (radix ignored); pass 'pseudo' for the legacy time-seeded generator with configurable radix (collision-prone, opt-in only).",
      inputSchema: z.object({
        radix: z.number().optional().default(16).describe("The radix for the generated characters — integer between 2 and 36, pseudo mode only (ignored for rfc4122; default 16); out-of-range fails with a clear error"),
        algorithm: z.enum(["pseudo", "rfc4122"]).optional().default("rfc4122").describe("'rfc4122' (default, crypto-random UUIDv4) or 'pseudo' (legacy time-seeded)")
      }),
      outputSchema: z.object({
        result: z.string().describe("A unique identifier string")
      }),
      metadata : {
        group : "general-utillities",
      },
      handler: async ({ radix, algorithm }) => {
        const result = utils.generateUuid(radix, algorithm);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    slowDown: {
      urlName: "slow-down",
      title: "Slow Down",
      description: "Pauses execution for a specified amount of time (in milliseconds).",
      inputSchema: z.object({
        timeDelay: z.number().optional().default(7747).describe("The delay in milliseconds (default: 7747)")
      }),
      outputSchema: z.object({
        result: z.any().describe("Resolves after the delay (no value)")
      }),
      metadata : {
        group : "general-utillities",
      },
      handler: async ({ timeDelay }) => {
        const result = await utils.slowDown(timeDelay);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    enumerate: {
      urlName: "enumerate",
      title: "Enumerate",
      description: "Formats an array of strings into a grammatically correct list (e.g., 'a, b, or c').",
      inputSchema: z.object({
        items: z.array(z.string()).describe("Array of strings to enumerate"),
        useAnd: z.boolean().optional().default(false).describe("Use 'and' as last connector (default: 'or')")
      }),
      outputSchema: z.object({
        result: z.string().describe("Grammatically formatted list string")
      }),
      metadata : {
        group : "general-utillities",
      },
      handler: async ({ items, useAnd }) => {
        const result = utils.enumerate(items, useAnd);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getRandomNumber: {
      urlName: "get-random-number",
      title: "Get Random Number",
      description: "Generates a random integer within a range [min, max).",
      inputSchema: z.object({
        min: z.number().optional().default(0).describe("The lower bound (inclusive)"),
        max: z.number().optional().default(10).describe("The upper bound (exclusive)")
      }),
      outputSchema: z.object({
        result: z.number().describe("Random integer in the range [min, max)")
      }),
      metadata : {
        group : "general-utillities",
      },
      handler: async ({ min, max }) => {
        const result = utils.getRandomNumber(min, max);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getNumericValue: {
      urlName: "get-numeric-value",
      title: "Get Numeric Value",
      description: "Extracts the first numeric value (integer or decimal, optionally with commas) from a string.",
      inputSchema: z.object({
        str: z.string().describe("The input string")
      }),
      outputSchema: z.object({
        result: z.number().describe("The extracted numeric value, or NaN if not found")
      }),
      metadata : {
        group : "general-utillities",
      },
      handler: async ({ str }) => {
        const result = utils.getNumericValue(str);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getValidatedStringValue: {
      urlName: "get-validated-string-value",
      title: "Get Validated String Value",
      description: "Converts a value to a string, but returns null if input is null or undefined.",
      inputSchema: z.object({
        input: z.any().describe("The value to convert")
      }),
      outputSchema: z.object({
        result: z.string().nullable().describe("String representation of input, or null if input was null/undefined")
      }),
      metadata : {
        group : "general-utillities",
      },
      handler: async ({ input }) => {
        const result = utils.getValidatedStringValue(input);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    replaceWithForwardSlash: {
      urlName: "replace-with-forward-slash",
      title: "Replace With Forward Slash",
      description: "Replaces all backslashes with forward slashes in a string.",
      inputSchema: z.object({
        str: z.string().describe("The input string")
      }),
      outputSchema: z.object({
        result: z.string().describe("String with forward slashes")
      }),
      metadata : {
        group : "general-utillities",
      },
      handler: async ({ str }) => {
        const result = utils.replaceWithForwardSlash(str);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    
  

    // NODE-UTILS
    spawnOnChildProcess: {
      urlName: "spawn-on-child-process",
      title: "Spawn Node Child Process",
      description: "Spawns a new Node.js child process by forking the specified JavaScript file. Sets up default listeners for message, error, and close events.",
      inputSchema: z.object({
        filePath: z.string().describe("The path to the Node.js script to fork")
      }),
      outputSchema: z.object({
        result: z.string().describe("Child process spawned successfully")
      }),
      metadata : {
        group : "node-utillities",
      },
      handler: ({ filePath }) => {
        const result = utils.spawnOnChildProcess(filePath);
        return { content: [{ type: "text", text: JSON.stringify({ result: "Child process spawned" }) }] };
      }
    },
    runSystemCommand: {
      urlName: "run-system-command",
      title: "Run System Command",
      description: "Executes a system binary within a restricted working directory with security checks. Verifies execution path boundaries, sanitizes arguments, and strips environment variables.",
      inputSchema: z.object({
        command: z.string().describe("The shell command to execute (e.g., 'echo hello')"),
        cwd: z.string().describe("The target working directory where the execution boundary should be enforced")
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean().describe("true if command executed successfully"),
          message: z.string().describe("Status message"),
          stdout: z.string().optional().describe("Standard output"),
          stderr: z.string().optional().describe("Standard error"),
          command: z.string().optional().describe("The command executed")
        }).describe("Result object indicating success or failure")
      }),
      metadata : {
        group : "node-utillities",
      },
      handler: async ({ command, cwd }) => {
        const result = await utils.runSystemCommand(command, cwd);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    // JSON
    parseValidatedJSON: {
      urlName: "parse-validated-json",
      title: "Parse Validated JSON",
      description: "Attempts to parse a string as JSON. Returns the original input if parsing fails (handles invalid JSON gracefully).",
      inputSchema: z.object({
        input: z.string().describe("The string to parse")
      }),
      outputSchema: z.object({
        result: z.any().describe("Parsed JSON object, or the original input if parsing failed")
      }),
      metadata : {
        group : "json-utillities",
      },
      handler: async ({ input }) => {
        const result = utils.parseValidatedJSON(input);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    // createJsonFileObject: {
    //   urlName: "create-json-file-object",
    //   title: "Create JSON File Object",
    //   description: "Creates a JSON file manager object for storing and retrieving data from a JSON file. Creates the file with an empty array if it doesn't exist.",
    //   inputSchema: z.object({
    //     path: z.string().describe("The directory path where the JSON file will be stored"),
    //     fileName: z.string().describe("The name of the JSON file")
    //   }),
    //   outputSchema: z.object({
    //     result: z.object({
    //       getSavedData: z.function().describe("Async function to retrieve stored data"),
    //       addData: z.function().describe("Async function to add data to stored array"),
    //       clearData: z.function().describe("Async function to clear all data")
    //     })
    //   }),
    //   metadata : {
    //     group : "json-utillities",
    //   },
    //   handler: async ({ path, fileName }) => {
    //     const result = await utils.createJsonFileObject(path, fileName);
    //     return { content: [{ type: "text", text: JSON.stringify({ result: "JSON file object created" }) }] };
    //   }
    // },

    // OBJECTS-ARRAY
    getValidatedPropValues: {
      urlName: "get-validated-prop-values",
      title: "Get Validated Property Values",
      description: "Gets validated property values from a nested object by traversing the specified property names path.",
      inputSchema: z.object({
        objStr: z.string().describe("JSON string of the object"),
        propNames: z.array(z.string()).describe("Array of property names to traverse")
      }),
      outputSchema: z.object({
        result: z.any().describe("The property values at the specified path")
      }),
      metadata : {
        group : "objects-array-utillities",
      },
      handler: ({ objStr, propNames }) => {
        const result = utils.getValidatedPropValues(JSON.parse(objStr), propNames);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    isObjectInArray: {
      urlName: "is-object-in-array",
      title: "Is Object In Array",
      description: "Checks if an object exists in an array. Optionally checks only specific keys for comparison.",
      inputSchema: z.object({
        objStr: z.string().describe("JSON string of the object to find"),
        arrStr: z.string().describe("JSON string of the array to search"),
        keysToCheck: z.array(z.string()).optional().describe("Specific keys to compare")
      }),
      outputSchema: z.object({
        result: z.boolean().describe("true if object exists in array, false otherwise")
      }),
      metadata : {
        group : "objects-array-utillities",
      },
      handler: async ({ objStr, arrStr, keysToCheck }) => {
        const result = utils.isObjectInArray(JSON.parse(objStr), JSON.parse(arrStr), keysToCheck);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getAllObjectKeys: {
      urlName: "get-all-object-keys",
      title: "Get All Object Keys",
      description: "Gets all unique keys from an array of objects.",
      inputSchema: z.object({
        arrStr: z.string().describe("JSON string of array of objects")
      }),
      outputSchema: z.object({
        result: z.array(z.string()).describe("Array of unique key names")
      }),
      metadata : {
        group : "objects-array-utillities",
      },
      handler: async ({ arrStr }) => {
        const result = utils.getAllObjectKeys(JSON.parse(arrStr));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    sortObjectsByDate: {
      urlName: "sort-objects-by-date",
      title: "Sort Objects By Date",
      description: "Sorts an array of objects by a date property (default: 'dateCreated').",
      inputSchema: z.object({
        arrStr: z.string().describe("JSON string of array of objects"),
        dateProp: z.string().optional().default("dateCreated").describe("Date property name (default: 'dateCreated')"),
        ascending: z.boolean().optional().default(true).describe("Sort ascending (default: true)")
      }),
      outputSchema: z.object({
        result: z.array(z.any()).describe("Sorted array of objects")
      }),
      metadata : {
        group : "objects-array-utillities",
      },
      handler: async ({ arrStr, dateProp, ascending }) => {
        const result = utils.sortObjectsByDate(JSON.parse(arrStr), dateProp, ascending);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    sortObjectsByPropName: {
      urlName: "sort-objects-by-prop-name",
      title: "Sort Objects By Property Name",
      description: "Sorts an array of objects by a specific property.",
      inputSchema: z.object({
        arrStr: z.string().describe("JSON string of array of objects"),
        propName: z.string().describe("Property name to sort by"),
        ascending: z.boolean().optional().default(true).describe("Sort ascending (default: true)")
      }),
      outputSchema: z.object({
        result: z.array(z.any()).describe("Sorted array of objects")
      }),
      metadata : {
        group : "objects-array-utillities",
      },
      handler: async ({ arrStr, propName, ascending }) => {
        const result = utils.sortObjectsByPropName(JSON.parse(arrStr), propName, ascending);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    objectToString: {
      urlName: "object-to-string",
      title: "Object To String",
      description: "Converts an object to a readable string format with key-value pairs separated by a delimiter.",
      inputSchema: z.object({
        objStr: z.string().describe("JSON string of the object"),
        delimiter: z.string().optional().default(", ").describe("Separator between key-value pairs (default: ', ')")
      }),
      outputSchema: z.object({
        result: z.string().describe("Readable string representation of the object")
      }),
      metadata : {
        group : "objects-array-utillities",
      },
      handler: async ({ objStr, delimiter }) => {
        const result = utils.objectToString(JSON.parse(objStr), delimiter);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    isObjectUnique: {
      urlName: "is-object-unique",
      title: "Is Object Unique",
      description: "Checks if an object is unique in an array. Optionally checks only specific keys.",
      inputSchema: z.object({
        objStr: z.string().describe("JSON string of the object to check"),
        arrStr: z.string().describe("JSON string of the array"),
        keys: z.array(z.string()).optional().describe("Specific keys to compare")
      }),
      outputSchema: z.object({
        result: z.boolean().describe("true if object is unique in array")
      }),
      metadata : {
        group : "objects-array-utillities",
      },
      handler: async ({ objStr, arrStr, keys }) => {
        const result = utils.isObjectUnique(JSON.parse(objStr), JSON.parse(arrStr), keys);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    filterUnlistedObjects: {
      urlName: "filter-unlisted-objects",
      title: "Filter Unlisted Objects",
      description: "Filters out objects that are already in a local list based on key comparison.",
      inputSchema: z.object({
        localObjectsStr: z.string().describe("JSON string of local objects"),
        allObjectsStr: z.string().describe("JSON string of all objects"),
        keys: z.array(z.string()).optional().describe("Specific keys to compare")
      }),
      outputSchema: z.object({
        result: z.array(z.any()).describe("Filtered array of objects not in local list")
      }),
      metadata : {
        group : "objects-array-utillities",
      },
      handler: async ({ localObjectsStr, allObjectsStr, keys }) => {
        const result = utils.filterUnlistedObjects(JSON.parse(localObjectsStr), JSON.parse(allObjectsStr), keys);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    shuffleArr: {
      urlName: "shuffle-arr",
      title: "Shuffle Array",
      description: "Shuffles an array using the Fisher-Yates algorithm.",
      inputSchema: z.object({
        arrStr: z.string().describe("JSON string of the array")
      }),
      outputSchema: z.object({
        result: z.array(z.any()).describe("Shuffled array")
      }),
      metadata : {
        group : "objects-array-utillities",
      },
      handler: async ({ arrStr }) => {
        const result = utils.shuffleArr(JSON.parse(arrStr));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    objectCompare: {
      urlName: "object-compare",
      title: "Object Compare",
      description: "Compares two objects for equality.",
      inputSchema: z.object({
        targetStr: z.string().describe("JSON string of target object"),
        sourceStr: z.string().describe("JSON string of source object")
      }),
      outputSchema: z.object({
        result: z.boolean().describe("true if objects are equal")
      }),
      metadata : {
        group : "objects-array-utillities",
      },
      handler: async ({ targetStr, sourceStr }) => {
        const result = utils.objectCompare(JSON.parse(targetStr), JSON.parse(sourceStr));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    assignProps: {
      urlName: "assign-props",
      title: "Assign Properties",
      description: "Recursively assigns properties from source to target object.",
      inputSchema: z.object({
        targetStr: z.string().describe("JSON string of target object"),
        sourceStr: z.string().describe("JSON string of source object")
      }),
      outputSchema: z.object({
        result: z.any().describe("Target object with assigned properties")
      }),
      metadata : {
        group : "objects-array-utillities",
      },
      handler: async ({ targetStr, sourceStr }) => {
        const result = utils.assignProps(JSON.parse(targetStr), JSON.parse(sourceStr));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    deepMerge: {
      urlName: "deep-merge",
      title: "Deep Merge",
      description: "Deep merges multiple objects together. Properties from later objects override earlier ones.",
      inputSchema: z.object({
        targetStr: z.string().describe("JSON string of base/target object"),
        sourceStr: z.string().describe("JSON string of source object to merge in")
      }),
      outputSchema: z.object({
        result: z.any().describe("Deep merged object")
      }),
      metadata : {
        group : "objects-array-utillities",
      },
      handler: async ({ targetStr, sourceStr }) => {
        const result = utils.deepMerge(JSON.parse(targetStr), JSON.parse(sourceStr));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    // STRING
    toUrl: {
      urlName: "to-url",
      title: "To URL Slug",
      description: "Converts a string to a URL-friendly slug (lowercase, hyphens for spaces, removes special characters).",
      inputSchema: z.object({
        str: z.string().describe("The input string to convert")
      }),
      outputSchema: z.object({
        result: z.string().describe("URL-friendly slug string")
      }),
      metadata : {
        group : "string-utillities",
      },
      handler: async ({ str }) => {
        const result = utils.toUrl(str);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    toCapitalize: {
      urlName: "to-capitalize",
      title: "To Capitalize",
      description: "Capitalizes the first letter of a string and lowercases the rest.",
      inputSchema: z.object({
        str: z.string().describe("The input string")
      }),
      outputSchema: z.object({
        result: z.string().describe("String with first letter capitalized")
      }),
      metadata : {
        group : "string-utillities",
      },
      handler: async ({ str }) => {
        const result = utils.toCapitalize(str);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    toCapitalizeAll: {
      urlName: "to-capitalize-all",
      title: "To Capitalize All",
      description: "Capitalizes the first letter of each word in a string.",
      inputSchema: z.object({
        str: z.string().describe("The input string")
      }),
      outputSchema: z.object({
        result: z.string().describe("String with each word capitalized")
      }),
      metadata : {
        group : "string-utillities",
      },
      handler: async ({ str }) => {
        const result = utils.toCapitalizeAll(str);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    toNormalString: {
      urlName: "to-normal-string",
      title: "To Normal String",
      description: "Converts camelCase, snake_case, or kebab-case to a normal string with spaces (first letter capitalized, the rest lowercased).",
      inputSchema: z.object({
        str: z.string().describe("The input string"),
        previousFormat: z.enum(["camel-case", "underscored", "kebab-case"]).optional().describe("Previous format: 'camel-case', 'underscored', or 'kebab-case'")
      }),
      metadata : {
        group : "string-utillities",
      },
      outputSchema: z.object({
        result: z.string().describe("Normal string with title case words")
      }),
      handler: async ({ str, previousFormat }) => {
        const result = utils.toNormalString(str, previousFormat);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getInitials: {
      urlName: "get-initials",
      title: "Get Initials",
      description: "Gets initials from a full name string (e.g., 'John Doe' -> 'JD').",
      inputSchema: z.object({
        str: z.string().describe("The name string")
      }),
      outputSchema: z.object({
        result: z.string().describe("Initials string (e.g., 'JD')")
      }),
      metadata : {
        group : "string-utillities",
      },
      handler: async ({ str }) => {
        const result = utils.getInitials(str);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    toCamelCase: {
      urlName: "to-camel-case",
      title: "To Camel Case",
      description: "Converts a string to camelCase. Supports URL format (hyphen separator) and initial capitalization options.",
      inputSchema: z.object({
        str: z.string().describe("The input string"),
        url: z.boolean().optional().describe("Use hyphen separator for URL format"),
        initialCap: z.boolean().optional().describe("First letter capitalized")
      }),
      outputSchema: z.object({
        result: z.string().describe("CamelCase string")
      }),
      metadata : {
        group : "string-utillities",
      },
      handler: async ({ str, url, initialCap }) => {
        const result = utils.toCamelCase(str, url, initialCap);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    // URL
    urlConstructor: {
      urlName: "url-constructor",
      title: "URL Constructor",
      description: "Reconstructs a URL from its parts (protocol, domain, path, etc.).",
      inputSchema: z.object({
        urlString: z.string().describe("The URL to process")
      }),
      outputSchema: z.object({
        result: z.string().describe("Reconstructed URL string")
      }),
      metadata : {
        group : "url-utillities",
      },
      handler: async ({ urlString }) => {
        const result = utils.urlConstructor(urlString);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    objectToQueryString: {
      urlName: "object-to-query-string",
      title: "Object To Query String",
      description: "Converts a JavaScript object to a URL query string (e.g., {a: 1, b: 2} -> 'a=1&b=2').",
      inputSchema: z.object({
        obj: z.string().describe("JSON string of the object")
      }),
      outputSchema: z.object({
        result: z.string().describe("Query string (e.g., 'a=1&b=2')")
      }),
      metadata : {
        group : "url-utillities",
      },
      handler: ({ obj }) => {
        const result = utils.objectToQueryString(JSON.parse(obj));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    queryStringToObject: {
      urlName: "query-string-to-object",
      title: "Query String To Object",
      description: "Converts a query string to a JavaScript object (with or without leading '?').",
      inputSchema: z.object({
        queryString: z.string().describe("The query string (with or without leading '?')")
      }),
      outputSchema: z.object({
        result: z.record(z.any()).describe("JavaScript object parsed from query string")
      }),
      metadata : {
        group : "url-utillities",
      },
      handler: async ({ queryString }) => {
        const result = utils.queryStringToObject(queryString);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    urlToQueryStringObject: {
      urlName: "url-to-query-string-object",
      title: "URL To Query String Object",
      description: "Parses a URL and extracts query parameters as an object.",
      inputSchema: z.object({
        urlString: z.string().describe("The full URL"),
        trailingSlash: z.boolean().optional().describe("Add trailing slash to path")
      }),
      // The handler always returns { result }; `result` itself is null for invalid URLs.
      // The top-level schema must stay a plain object (MCP structuredContent requirement).
      outputSchema: z.object({
        result: z.object({
          queryObject: z.record(z.any()).describe("Parsed query parameters as an object"),
          originalUrl: z.string().describe("The URL string as provided"),
          origin: z.string().describe("Protocol + host (e.g., 'https://example.com')"),
          pathName: z.string().describe("Path without leading slash (trailing slash if trailingSlash=true)"),
          queryString: z.string().describe("Re-serialized query string from the parsed object"),
          urlWithoutQueryString: z.string().describe("Origin + path, without the query string")
        }).nullable().describe("Parsed URL components and query parameters, or null if the URL is invalid")
      }),
      metadata : {
        group : "url-utillities",
      },
      handler: async ({ urlString, trailingSlash }) => {
        const result = utils.urlToQueryStringObject(urlString, trailingSlash);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    objectToDotNotation: {
      urlName: "object-to-dot-notation",
      title: "Object To Dot Notation",
      description: "Converts a nested object to dot notation (e.g., {a: {b: 1}} -> {a.b: 1}).",
      inputSchema: z.object({
        obj: z.string().describe("JSON string of the object")
      }),
      outputSchema: z.object({
        result: z.record(z.any()).describe("Object with dot notation keys")
      }),
      metadata : {
        group : "url-utillities",
      },
      handler: ({ obj }) => {
        const result = utils.objectToDotNotation(JSON.parse(obj));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    dotNotationToObject: {
      urlName: "dot-notation-to-object",
      title: "Dot Notation To Object",
      description: "Converts dot notation back to a nested object (e.g., {a.b: 1} -> {a: {b: 1}}).",
      inputSchema: z.object({
        dotNotationStr: z.string().describe("JSON string of dot notation object")
      }),
      outputSchema: z.object({
        result: z.record(z.any()).describe("Nested JavaScript object")
      }),
      metadata : {
        group : "url-utillities",
      },
      handler: ({ dotNotationStr }) => {
        const result = utils.dotNotationToObject(JSON.parse(dotNotationStr));
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    getDomain: {
      urlName: "get-domain",
      title: "Get Domain",
      description: "Extracts the domain from a URL (removes protocol and www).",
      inputSchema: z.object({
        url: z.string().describe("The URL")
      }),
      outputSchema: z.object({
        result: z.string().describe("Domain string")
      }),
      metadata : {
        group : "url-utillities",
      },
      handler: async ({ url }) => {
        const result = utils.getDomain(url);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    checkSubDomain: {
      urlName: "check-sub-domain",
      title: "Check Sub Domain",
      description: "Checks if a URL contains the domain of another URL (subdomain detection).",
      inputSchema: z.object({
        mainUrl: z.string().describe("The main URL"),
        subUrl: z.string().describe("The URL to check")
      }),
      outputSchema: z.object({
        result: z.boolean().describe("true if subUrl is a subdomain of mainUrl")
      }),
      metadata : {
        group : "url-utillities",
      },
      handler: async ({ mainUrl, subUrl }) => {
        const result = utils.checkSubDomain(mainUrl, subUrl);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    // NEW CAPABILITIES (added 2026-12-16) — fs search/glob/append, hashing, CSV/base64,
    // gated network fetch, read-only git.
    appendFile: {
      urlName: "append-file",
      title: "Append File (Async)",
      description: "Asynchronously appends data to a file (creates it when missing; JSONL-friendly). Requires write permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the file"),
        content: z.string().describe("The data to append (string)"),
        encoding: z.string().optional().default("utf8").describe("File encoding (default: 'utf8')")
      }),
      outputSchema: z.object({
        result: z.object({
          result: z.boolean(),
          status: z.string(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, content, encoding }) => {
        const result = await utils.appendFile(path, content, { encoding: encoding || "utf8" });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    appendFileSync: {
      urlName: "append-file-sync",
      title: "Append File (Sync)",
      description: "Synchronously appends data to a file (creates it when missing). Requires write permission on the path.",
      inputSchema: z.object({
        path: z.string().describe("The path to the file"),
        content: z.string().describe("The data to append (string)"),
        encoding: z.string().optional().default("utf8").describe("File encoding (default: 'utf8')")
      }),
      outputSchema: z.object({
        result: z.object({
          result: z.boolean(),
          status: z.string(),
          message: z.string()
        })
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, content, encoding }) => {
        const result = utils.appendFileSync(path, content, { encoding: encoding || "utf8" });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      },
      isSync: true,
    },
    searchInFiles: {
      urlName: "search-in-files",
      title: "Search In Files",
      description: "Regex search over a permission-gated directory tree. filePattern is a glob over file base names (subset: * ? **). Binary/oversized files are skipped; results are capped (match entries carry file relative to root, 1-based line, text, optional context). Pass cursor:\"start\" then follow nextCursor to page truncated results without the cap (walk-order pages). Calls carrying a progress token receive notifications/progress while the tree is walked.",
      inputSchema: z.object({
        path: z.string().describe("Root directory to search (requires read permission)"),
        pattern: z.string().describe("JavaScript regular expression to match per line"),
        filePattern: z.string().optional().describe("Glob over file base names, e.g. '*.js' or '**/*.test.ts' (default: all files)"),
        caseSensitive: z.boolean().optional().default(false).describe("Case-sensitive matching (default false)"),
        contextLines: z.number().optional().default(0).describe("Lines of context before/after each match (default 0)"),
        maxMatches: z.number().optional().default(200).describe("Matches per page (default 200)"),
        maxPerFile: z.number().optional().default(50).describe("Per-file match cap (default 50)"),
        excludedDirs: z.array(z.string()).optional().describe("Directory NAMES to skip anywhere in the tree, e.g. ['node_modules','.git']"),
        maxFileSizeBytes: z.number().optional().default(2000000).describe("Skip files larger than this (default 2,000,000)"),
        cursor: z.string().optional().describe("Pagination: \"start\" for page 0, or the nextCursor from a previous page (invalid cursor → error field). Omit for the legacy single-cap behavior")
      }),
      outputSchema: z.object({
        result: z.object({
          matches: z.array(z.object({
            file: z.string().describe("Path relative to the search root, forward-slash separated"),
            line: z.number().describe("1-based line number"),
            text: z.string().describe("Matching line text"),
            context: z.array(z.string()).optional().describe("Context lines (when contextLines > 0)")
          })),
          truncated: z.boolean().describe("true when a cap cut the results"),
          filesScanned: z.number().describe("Text files actually scanned"),
          nextCursor: z.string().optional().describe("Continuation cursor (only when cursor was passed and more matches remain)"),
          error: z.string().optional().describe("Set when the regex/cursor was invalid or the walk failed")
        })
      }),
      metadata : {
        group : "fs-file-utillities",
      },
      handler: async ({ path, pattern, filePattern, caseSensitive, contextLines, maxMatches, maxPerFile, excludedDirs, maxFileSizeBytes, cursor }, extra) => {
        const result = await utils.searchInFiles({
          path, pattern, filePattern, caseSensitive, contextLines, maxMatches, maxPerFile,
          excludedDirs: excludedDirs ?? [],
          maxFileSizeBytes,
          cursor: cursor ?? null,
          onProgress: progressReporterFor(extra, { label: "files scanned" })
        });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    findFilesByPattern: {
      urlName: "find-files-by-pattern",
      title: "Find Files By Pattern",
      description: "Glob discovery over a permission-gated tree (e.g. '**/*.js'). Documented subset: * (within a segment), ? (single char), ** (across directories); everything else is literal. Returns root-relative paths, sorted, capped (maxResults). Pass cursor:\"start\" then follow nextCursor to page truncated results (walk-order pages).",
      inputSchema: z.object({
        root: z.string().describe("Root directory (requires read permission)"),
        pattern: z.string().describe("Glob pattern; without '/' it matches base names at any depth, with '/' it matches the relative path"),
        excludedDirs: z.array(z.string()).optional().describe("Directory NAMES to skip anywhere in the tree, e.g. ['node_modules']"),
        maxResults: z.number().optional().default(1000).describe("Results per page (default 1000)"),
        cursor: z.string().optional().describe("Pagination: \"start\" for page 0, or the nextCursor from a previous page (invalid cursor → error field). Omit for the legacy sorted single-cap behavior")
      }),
      outputSchema: z.object({
        result: z.object({
          matches: z.array(z.string()).describe("Root-relative file paths, forward-slash separated (sorted when no cursor; walk-order when paginating)"),
          truncated: z.boolean().describe("true when the page cap cut the list"),
          nextCursor: z.string().optional().describe("Continuation cursor (only when cursor was passed and more results remain)"),
          error: z.string().optional().describe("Set when the pattern/cursor was invalid or the walk failed")
        })
      }),
      metadata : {
        group : "fs-directory-utillities",
      },
      handler: async ({ root, pattern, excludedDirs, maxResults, cursor }) => {
        const result = await utils.findFilesByPattern({ root, pattern, excludedDirs: excludedDirs ?? [], maxResults, cursor: cursor ?? null });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    hashString: {
      urlName: "hash-string",
      title: "Hash String",
      description: "Cryptographic hash of a UTF-8 string. algorithm is allowlisted (sha256 default, sha512, sha1, md5); output hex (default) or base64.",
      inputSchema: z.object({
        data: z.string().describe("The string to hash"),
        algorithm: z.enum(["sha256", "sha512", "sha1", "md5"]).optional().default("sha256").describe("Hash algorithm (allowlist)"),
        outputEncoding: z.enum(["hex", "base64"]).optional().default("hex").describe("Digest encoding (default hex)")
      }),
      outputSchema: z.object({
        result: z.string().describe("Hex or base64 digest")
      }),
      metadata : {
        group : "hash-utillities",
      },
      handler: async ({ data, algorithm, outputEncoding }) => {
        const result = utils.hashString(data, algorithm, outputEncoding);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    hashFile: {
      urlName: "hash-file",
      title: "Hash File",
      description: "Cryptographic hash of a file, streamed (no full load) — download verification/dedupe. Requires read permission. algorithm allowlist: sha256 (default), sha512, sha1, md5.",
      inputSchema: z.object({
        path: z.string().describe("The file to hash (requires read permission)"),
        algorithm: z.enum(["sha256", "sha512", "sha1", "md5"]).optional().default("sha256").describe("Hash algorithm (allowlist)"),
        outputEncoding: z.enum(["hex", "base64"]).optional().default("hex").describe("Digest encoding (default hex)")
      }),
      outputSchema: z.object({
        result: z.string().describe("Hex or base64 digest")
      }),
      metadata : {
        group : "hash-utillities",
      },
      handler: async ({ path, algorithm, outputEncoding }) => {
        const result = await utils.hashFile(path, algorithm, outputEncoding);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    parseCsv: {
      urlName: "parse-csv",
      title: "Parse CSV",
      description: "RFC-4180 CSV parser: quoted delimiters/newlines, doubled-quote escapes, CRLF; rows array-of-arrays (header included when present). maxRows (0 = unlimited) caps output.",
      inputSchema: z.object({
        data: z.string().describe("The CSV text"),
        delimiter: z.string().optional().default(",").describe("Field delimiter (default ',')"),
        quote: z.string().optional().default('"').describe("Quote character (default double-quote)"),
        escape: z.string().optional().default('"').describe("Escape character inside quotes (default doubles the quote)"),
        maxRows: z.number().optional().default(0).describe("Row cap, 0 = unlimited (default 0)")
      }),
      outputSchema: z.object({
        result: z.object({
          rows: z.array(z.array(z.string())).describe("Parsed rows (header row included when present)"),
          truncated: z.boolean().describe("true when maxRows cut the input")
        })
      }),
      metadata : {
        group : "string-utillities",
      },
      handler: async ({ data, delimiter, quote, escape, maxRows }) => {
        const result = utils.parseCsv(data, { delimiter, quote, escape, maxRows });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    base64Encode: {
      urlName: "base64-encode",
      title: "Base64 Encode",
      description: "Encodes a string to base64 (utf-8 input).",
      inputSchema: z.object({
        str: z.string().describe("The text to encode"),
        encoding: z.string().optional().default("utf8").describe("Input text encoding (default utf8)")
      }),
      outputSchema: z.object({
        result: z.string().describe("base64 string")
      }),
      metadata : {
        group : "string-utillities",
      },
      handler: async ({ str, encoding }) => {
        const result = utils.base64Encode(str, encoding);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    base64Decode: {
      urlName: "base64-decode",
      title: "Base64 Decode",
      description: "Decodes a base64 string to UTF-8. Strict validation: illegal characters, mid-string padding, and impossible lengths are rejected (isError result) instead of silently mangled.",
      inputSchema: z.object({
        str: z.string().describe("The base64 string to decode")
      }),
      outputSchema: z.object({
        result: z.string().describe("Decoded text")
      }),
      metadata : {
        group : "string-utillities",
      },
      handler: async ({ str }) => {
        const result = utils.base64Decode(str);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    stripHtml: {
      urlName: "strip-html",
      title: "Strip HTML (Best-Effort Text Extraction)",
      description: "Extracts plain text from HTML markup: drops comments and script/style/noscript/template/svg/math content, keeps <title>, block tags become line breaks, <li> open '- ' bullets, table cells space-separate, numeric + ~50 common named entities decode (unknown entities stay verbatim). Regex-based — explicitly NOT an HTML parser; unusual markup may extract imperfectly (documented). Never throws.",
      inputSchema: z.object({
        html: z.string().describe("HTML source (UTF-8 string)")
      }),
      outputSchema: z.object({
        result: z.string().describe("Extracted plain text (whitespace normalized)")
      }),
      metadata : {
        group : "string-utillities",
      },
      handler: async ({ html }) => {
        const result = utils.stripHtml(html);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    fetchUrl: {
      urlName: "fetch-url",
      title: "Fetch URL (Gated)",
      description: "Fail-closed HTTP GET/HEAD: host must match the server's networkAllowedHosts allowlist; scheme http(s) only; resolved addresses checked against private/loopback/link-local ranges (SSRF); redirects re-validated per hop; streamed body capped at maxBytes. Text bodies only (binary content discarded with a note). extractText:true swaps an HTML body for strip-html's best-effort text (non-HTML bodies returned as-is). DNS-rebinding caveat documented.",
      inputSchema: z.object({
        url: z.string().describe("Absolute http(s) URL"),
        method: z.enum(["GET", "HEAD"]).optional().default("GET").describe("GET or HEAD only"),
        headers: z.record(z.string()).optional().describe("Optional request headers"),
        timeoutMs: z.number().optional().default(15000).describe("Overall timeout (default 15000)"),
        maxBytes: z.number().optional().default(5000000).describe("Response body cap (default 5,000,000)"),
        maxRedirects: z.number().optional().default(5).describe("Redirect hop cap (default 5)"),
        extractText: z.boolean().optional().default(false).describe("For text/html and application/xhtml+xml responses: replace body with extracted plain text (regex best-effort, NOT a parser). Other content-types return the body as-is with extracted:false.")
      }),
      outputSchema: z.object({
        result: z.object({
          ok: z.boolean(),
          status: z.number(),
          statusText: z.string(),
          headers: z.record(z.string()),
          contentType: z.string(),
          binary: z.boolean(),
          body: z.string().nullable().describe("UTF-8 text body (null for HEAD/binary/no body)"),
          bytes: z.number(),
          truncated: z.boolean(),
          finalUrl: z.string(),
          message: z.string().optional(),
          extracted: z.boolean().optional().describe("Only with extractText:true — true when HTML was extracted, false when the content-type was not HTML")
        })
      }),
      metadata : {
        group : "network-utillities",
      },
      handler: async ({ url, method, headers, timeoutMs, maxBytes, maxRedirects, extractText }) => {
        const result = await utils.fetchUrl({ url, method, headers: headers ?? {}, timeoutMs, maxBytes, maxRedirects, extractText });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    gitReadOnly: {
      urlName: "git-read-only",
      title: "Git Read-Only",
      description: "Run an allowlisted read-only git subcommand (status, log, diff, show, blame, ls-files, rev-parse, describe) in a cwd with read permission. Shell-free spawn; pagers/ext-diff/ext-transport disabled; config injection (-c, --git-dir, --work-tree, --output, --config...) and all ambient GIT_* env blocked; creates no files. git stays banned in run-system-command.",
      inputSchema: z.object({
        cwd: z.string().describe("Repository (or subdir) to run in — requires read permission"),
        subcommand: z.enum(["status", "log", "diff", "show", "blame", "ls-files", "rev-parse", "describe"]).describe("Read-only git subcommand (allowlist)"),
        args: z.array(z.string()).optional().describe("Arguments for the subcommand, e.g. ['-n', '5'] or ['HEAD:README.md']"),
        timeoutMs: z.number().optional().default(30000).describe("Kill the git child after this many ms (default 30000)")
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          exitCode: z.number().nullable(),
          message: z.string(),
          stdout: z.string(),
          stderr: z.string(),
          truncated: z.boolean()
        })
      }),
      metadata : {
        group : "git-utillities",
      },
      handler: async ({ cwd, subcommand, args, timeoutMs }) => {
        const result = await utils.gitReadOnly(cwd, subcommand, args ?? [], { timeoutMs });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    statistics: {
      urlName: "statistics",
      title: "Descriptive Statistics",
      description: "count/min/max/mean/median/mode/variance/stdDev over numeric values (non-finite entries ignored). Population variance by default; { sample: true } uses the n-1 divisor. Empty input returns nulls, never a throw.",
      inputSchema: z.object({
        values: z.array(z.any()).describe("Numeric values; non-finite entries are filtered out"),
        sample: z.boolean().optional().default(false).describe("Sample (n-1) variance/stdDev instead of population")
      }),
      outputSchema: z.object({
        result: z.object({
          count: z.number(),
          min: z.number().nullable(),
          max: z.number().nullable(),
          mean: z.number().nullable(),
          median: z.number().nullable(),
          mode: z.array(z.number()),
          variance: z.number().nullable(),
          stdDev: z.number().nullable(),
          sample: z.boolean()
        })
      }),
      metadata : {
        group : "stats-utillities",
      },
      handler: async ({ values, sample }) => {
        const result = utils.statistics(values, { sample });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    percentile: {
      urlName: "percentile",
      title: "Percentile",
      description: "Percentile p (0-100) via linear interpolation between closest ranks (R-7 / NumPy default). null on empty input.",
      inputSchema: z.object({
        values: z.array(z.any()).describe("Numeric values"),
        p: z.number().describe("Percentile, 0-100")
      }),
      outputSchema: z.object({
        result: z.number().nullable().describe("Interpolated percentile (null if no numeric input)")
      }),
      metadata : {
        group : "stats-utillities",
      },
      handler: async ({ values, p }) => {
        const result = utils.percentile(values, p);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    linearRegression: {
      urlName: "linear-regression",
      title: "Linear Regression (OLS)",
      description: "Ordinary least-squares fit. Accepts [[x,y],…], [{x,y},…], or plain y-values (x=index). Returns slope/intercept/r2; nulls when undefined (<2 points or all x equal).",
      inputSchema: z.object({
        data: z.array(z.any()).describe("[x,y] pairs, {x,y} objects, or y-values (x=index)")
      }),
      outputSchema: z.object({
        result: z.object({
          n: z.number(),
          slope: z.number().nullable(),
          intercept: z.number().nullable(),
          r2: z.number().nullable()
        })
      }),
      metadata : {
        group : "stats-utillities",
      },
      handler: async ({ data }) => {
        const result = utils.linearRegression(data);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    movingAverage: {
      urlName: "moving-average",
      title: "Moving Average",
      description: "Trailing (default) or centered moving average. Output length equals input; windows reaching past the edges or containing a non-numeric entry are null.",
      inputSchema: z.object({
        values: z.array(z.any()).describe("Numeric series"),
        window: z.number().optional().default(3).describe("Window size (default 3)"),
        align: z.enum(["trailing", "centered"]).optional().default("trailing").describe("Window alignment")
      }),
      outputSchema: z.object({
        result: z.array(z.number().nullable()).describe("Moving averages (null where undefined)")
      }),
      metadata : {
        group : "stats-utillities",
      },
      handler: async ({ values, window, align }) => {
        const result = utils.movingAverage(values, { window, align });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    shannonEntropy: {
      urlName: "shannon-entropy",
      title: "Shannon Entropy",
      description: "Shannon entropy in bits per symbol over Unicode code points — a deterministic 'is this random / a secret / compressed?' signal an LLM cannot compute. \"aaaa\" → 0, \"ab\" → 1.",
      inputSchema: z.object({
        str: z.string().describe("Input string")
      }),
      outputSchema: z.object({
        result: z.number().describe("Bits per symbol (0 for empty or single-symbol input)")
      }),
      metadata : {
        group : "stats-utillities",
      },
      handler: async ({ str }) => {
        const result = utils.shannonEntropy(str);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    histogramBins: {
      urlName: "histogram-bins",
      title: "Histogram Bins",
      description: "Equal-width histogram over numeric values. binCount defaults to ceil(sqrt(n)); all-equal values fall into one unit-wide bin; max value lands in the last (inclusive) bin.",
      inputSchema: z.object({
        values: z.array(z.any()).describe("Numeric values"),
        binCount: z.number().optional().describe("Bin count (default ceil(sqrt(n)))")
      }),
      outputSchema: z.object({
        result: z.object({
          bins: z.array(z.object({ lower: z.number(), upper: z.number(), count: z.number() })),
          edges: z.array(z.number()),
          width: z.number(),
          count: z.number()
        })
      }),
      metadata : {
        group : "stats-utillities",
      },
      handler: async ({ values, binCount }) => {
        const result = utils.histogramBins(values, { binCount });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    bucketTimeSeries: {
      urlName: "bucket-time-series",
      title: "Bucket Time Series",
      description: "Group items into fixed-size epoch-ms buckets by a time field (epoch number, Date, or parseable string), summing a value field (each item counts 1 when value is omitted). Returns ascending buckets + a skipped count.",
      inputSchema: z.object({
        items: z.array(z.any()).describe("Items to bucket"),
        time: z.string().optional().default("timestamp").describe("Field resolving to a Date/epoch/string (default 'timestamp')"),
        value: z.string().optional().describe("Field to sum; omit to count each item as 1"),
        bucketMs: z.number().optional().default(86400000).describe("Bucket width in ms (default 86400000 = 1 day)")
      }),
      outputSchema: z.object({
        result: z.object({
          buckets: z.array(z.object({ bucketStart: z.number(), bucketEnd: z.number(), count: z.number(), sum: z.number() })),
          bucketMs: z.number(),
          skipped: z.number()
        })
      }),
      metadata : {
        group : "stats-utillities",
      },
      handler: async ({ items, time, value, bucketMs }) => {
        const result = utils.bucketTimeSeries(items, { time, value, bucketMs });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    groupBy: {
      urlName: "group-by",
      title: "Group By",
      description: "Group an array of objects by a field name into { [keyValue]: [items…] }, insertion order preserved.",
      inputSchema: z.object({ items: z.array(z.any()).describe("Array to group"), key: z.string().describe("Field name to group by") }),
      outputSchema: z.object({ result: z.record(z.array(z.any())) }),
      metadata: { group: "data-utillities" },
      handler: async ({ items, key }) => {
        const result = utils.groupBy(items, key);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    countBy: {
      urlName: "count-by",
      title: "Count By",
      description: "Count array items per value of a field: { [keyValue]: count }.",
      inputSchema: z.object({ items: z.array(z.any()).describe("Array"), key: z.string().describe("Field name") }),
      outputSchema: z.object({ result: z.record(z.number()) }),
      metadata: { group: "data-utillities" },
      handler: async ({ items, key }) => {
        const result = utils.countBy(items, key);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    aggregate: {
      urlName: "aggregate",
      title: "Aggregate (group + reduce)",
      description: "Group by a field and reduce metrics: [{ name, field?, op ∈ sum|avg|min|max|count }]. Returns one row per group in first-seen order.",
      inputSchema: z.object({
        items: z.array(z.any()).describe("Records"),
        by: z.string().describe("Field to group by"),
        metrics: z.array(z.object({ name: z.string(), field: z.string().optional(), op: z.enum(["sum", "avg", "min", "max", "count"]).optional() })).describe("Metrics to compute")
      }),
      outputSchema: z.object({ result: z.array(z.record(z.any())) }),
      metadata: { group: "data-utillities" },
      handler: async ({ items, by, metrics }) => {
        const result = utils.aggregate(items, { by, metrics });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    join: {
      urlName: "join",
      title: "Join (relational)",
      description: "Join two arrays of objects on a key field (or [leftKey, rightKey]). type inner|left. Merged rows are { ...left, ...right }.",
      inputSchema: z.object({
        left: z.array(z.any()).describe("Left records"),
        right: z.array(z.any()).describe("Right records"),
        on: z.union([z.string(), z.array(z.string())]).describe("Key field, or [leftKey, rightKey]"),
        type: z.enum(["inner", "left"]).optional().default("inner").describe("Join type (default inner)")
      }),
      outputSchema: z.object({ result: z.array(z.record(z.any())) }),
      metadata: { group: "data-utillities" },
      handler: async ({ left, right, on, type }) => {
        const result = utils.join(left, right, on, { type });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    uniqueBy: {
      urlName: "unique-by",
      title: "Unique By",
      description: "Dedupe an array of objects by a field, keeping the first occurrence, order preserved.",
      inputSchema: z.object({ items: z.array(z.any()).describe("Array"), key: z.string().describe("Field name") }),
      outputSchema: z.object({ result: z.array(z.any()) }),
      metadata: { group: "data-utillities" },
      handler: async ({ items, key }) => {
        const result = utils.uniqueBy(items, key);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    partition: {
      urlName: "partition",
      title: "Partition",
      description: "Split an array into [truthy, falsy] by a field's truthiness: [[matched…], [rest…]].",
      inputSchema: z.object({ items: z.array(z.any()).describe("Array"), predicate: z.string().describe("Field name tested for truthiness") }),
      outputSchema: z.object({ result: z.tuple([z.array(z.any()), z.array(z.any())]) }),
      metadata: { group: "data-utillities" },
      handler: async ({ items, predicate }) => {
        const result = utils.partition(items, predicate);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    chunk: {
      urlName: "chunk",
      title: "Chunk",
      description: "Split an array into consecutive arrays of at most `size` elements (size clamped to ≥1).",
      inputSchema: z.object({ items: z.array(z.any()).describe("Array"), size: z.number().describe("Max chunk size") }),
      outputSchema: z.object({ result: z.array(z.array(z.any())) }),
      metadata: { group: "data-utillities" },
      handler: async ({ items, size }) => {
        const result = utils.chunk(items, size);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    flatten: {
      urlName: "flatten",
      title: "Flatten",
      description: "Flatten a nested array up to `depth` (default Infinity).",
      inputSchema: z.object({ items: z.array(z.any()).describe("Nested array"), depth: z.number().optional().describe("Depth to flatten (default Infinity)") }),
      outputSchema: z.object({ result: z.array(z.any()) }),
      metadata: { group: "data-utillities" },
      handler: async ({ items, depth }) => {
        const result = utils.flatten(items, depth);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    pick: {
      urlName: "pick",
      title: "Pick Keys",
      description: "Return a new object containing only the listed keys that are present.",
      inputSchema: z.object({ object: z.record(z.any()).describe("Source object"), keys: z.array(z.string()).describe("Keys to keep") }),
      outputSchema: z.object({ result: z.record(z.any()) }),
      metadata: { group: "data-utillities" },
      handler: async ({ object, keys }) => {
        const result = utils.pick(object, keys);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    omit: {
      urlName: "omit",
      title: "Omit Keys",
      description: "Return a shallow copy without the listed keys.",
      inputSchema: z.object({ object: z.record(z.any()).describe("Source object"), keys: z.array(z.string()).describe("Keys to remove") }),
      outputSchema: z.object({ result: z.record(z.any()) }),
      metadata: { group: "data-utillities" },
      handler: async ({ object, keys }) => {
        const result = utils.omit(object, keys);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    renameKeys: {
      urlName: "rename-keys",
      title: "Rename Keys",
      description: "Shallow copy with keys renamed via a { oldKey: newKey } mapping.",
      inputSchema: z.object({ object: z.record(z.any()).describe("Source object"), mapping: z.record(z.string()).describe("oldKey → newKey") }),
      outputSchema: z.object({ result: z.record(z.any()) }),
      metadata: { group: "data-utillities" },
      handler: async ({ object, mapping }) => {
        const result = utils.renameKeys(object, mapping);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    compact: {
      urlName: "compact",
      title: "Compact / Prune",
      description: "Recursively drop null/undefined (and, with dropEmpty, \"\"/[]/{}) — also a context-saver. Pure copy.",
      inputSchema: z.object({ value: z.any().describe("Value to prune"), dropEmpty: z.boolean().optional().default(false).describe("Also drop empty string/array/object") }),
      outputSchema: z.object({ result: z.any() }),
      metadata: { group: "data-utillities" },
      handler: async ({ value, dropEmpty }) => {
        const result = utils.compact(value, { dropEmpty });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    // DATE ARITHMETIC & CRON (mission #7, 2026-12-18) — DST-correct math the
    // model cannot do unaided; contracts documented in docs/date-utils.md.
    addSubtractDate: {
      urlName: "add-subtract-date",
      title: "Add / Subtract Date (TZ-safe)",
      description: "Calendar-correct arithmetic in an IANA zone. day/week/month/quarter/year preserve WALL-CLOCK time of day across DST; hour-and-below add real elapsed time; month math clamps day-of-month (Jan-31 + 1 month → Feb-28/29). Bare ISO strings are wall time in timeZone; offset/Z strings, epoch ms are exact instants. Nonexistent wall times (spring-forward) normalize forward (timeOfDayExisted:false); ambiguous (fall-back) resolve EARLIER. Bad input → statusOk:false, never throws.",
      inputSchema: z.object({
        date: z.union([z.string(), z.number()]).optional().describe("Start (default now). Bare ISO = wall time in timeZone"),
        amount: z.number().int().describe("Signed integer amount; negative subtracts"),
        unit: calendarUnits.describe("Unit of amount"),
        timeZone: z.string().optional().describe("IANA zone (default: server host zone) — governs input interpretation and output")
      }),
      outputSchema: z.object({ result: dateResult }),
      metadata: { group: "date-utillities" },
      handler: async ({ date, amount, unit, timeZone }) => {
        const result = utils.addSubtractDate(date, amount, unit, { timeZone });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    datesBetween: {
      urlName: "dates-between",
      title: "Dates Between (signed full-unit count)",
      description: "Integer full units between two dates in an IANA zone, negative when to precedes from. Calendar units (day/week/month/quarter/year) measure wall-date distance with clamped anniversaries; hour-and-below measure real elapsed time — 09:00→09:00 across spring-forward is 1 day but 23 hours. Bare ISO strings are wall time in timeZone.",
      inputSchema: z.object({
        from: z.union([z.string(), z.number()]).describe("Start (bare ISO = wall time in timeZone)"),
        to: z.union([z.string(), z.number()]).describe("End"),
        unit: calendarUnits.optional().default("day").describe("Unit of the returned count (default day)"),
        timeZone: z.string().optional().describe("IANA zone (default: server host zone)")
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          unit: z.string().optional(),
          value: z.number().optional().describe("Signed count of full units")
        })
      }),
      metadata: { group: "date-utillities" },
      handler: async ({ from, to, unit, timeZone }) => {
        const result = utils.datesBetween(from, to, { unit, timeZone });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    addBusinessDays: {
      urlName: "add-business-days",
      title: "Add Business Days",
      description: "Shift a date by signed business days (Mon–Fri, skipping weekends and optional holidays) keeping wall time of day, in an IANA zone. Holidays accept bare ISO dates (YYYY-MM-DD, the local date in timeZone) or any parseable date. Start day itself never counts.",
      inputSchema: z.object({
        date: z.union([z.string(), z.number()]).optional().describe("Start (default now). Bare ISO = wall time in timeZone"),
        days: z.number().int().describe("Signed business-day count; negative goes back"),
        holidays: z.array(z.string()).optional().describe("Holiday dates to skip (ISO local dates recommended)"),
        timeZone: z.string().optional().describe("IANA zone (default: server host zone)")
      }),
      outputSchema: z.object({ result: dateResult }),
      metadata: { group: "date-utillities" },
      handler: async ({ date, days, holidays, timeZone }) => {
        const result = utils.addBusinessDays(date, days, { holidays, timeZone });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    startOfWeek: {
      urlName: "start-of-week",
      title: "Start Of Week",
      description: "First instant (00:00:00.000 wall) of the week containing the date, in an IANA zone. weekStartsOn: 0 Sunday (default) … 6 Saturday.",
      inputSchema: z.object({
        date: z.union([z.string(), z.number()]).optional().describe("Any instant inside the week (default now)"),
        weekStartsOn: z.number().int().min(0).max(6).optional().default(0).describe("First day of week (0=Sunday)"),
        timeZone: z.string().optional().describe("IANA zone (default: server host zone)")
      }),
      outputSchema: z.object({ result: dateResult }),
      metadata: { group: "date-utillities" },
      handler: async ({ date, weekStartsOn, timeZone }) => {
        const result = utils.startOfWeek(date, { weekStartsOn, timeZone });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    endOfWeek: {
      urlName: "end-of-week",
      title: "End Of Week",
      description: "Last instant (23:59:59.999 wall) of the week containing the date, in an IANA zone. weekStartsOn: 0 Sunday (default) … 6 Saturday.",
      inputSchema: z.object({
        date: z.union([z.string(), z.number()]).optional().describe("Any instant inside the week (default now)"),
        weekStartsOn: z.number().int().min(0).max(6).optional().default(0).describe("First day of week (0=Sunday)"),
        timeZone: z.string().optional().describe("IANA zone (default: server host zone)")
      }),
      outputSchema: z.object({ result: dateResult }),
      metadata: { group: "date-utillities" },
      handler: async ({ date, weekStartsOn, timeZone }) => {
        const result = utils.endOfWeek(date, { weekStartsOn, timeZone });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    startOfMonth: {
      urlName: "start-of-month",
      title: "Start Of Month",
      description: "First instant (1st, 00:00:00.000 wall) of the month containing the date, in an IANA zone.",
      inputSchema: z.object({
        date: z.union([z.string(), z.number()]).optional().describe("Any instant inside the month (default now)"),
        timeZone: z.string().optional().describe("IANA zone (default: server host zone)")
      }),
      outputSchema: z.object({ result: dateResult }),
      metadata: { group: "date-utillities" },
      handler: async ({ date, timeZone }) => {
        const result = utils.startOfMonth(date, { timeZone });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    endOfMonth: {
      urlName: "end-of-month",
      title: "End Of Month",
      description: "Last instant (last day, 23:59:59.999 wall) of the month containing the date, in an IANA zone — leap-safe.",
      inputSchema: z.object({
        date: z.union([z.string(), z.number()]).optional().describe("Any instant inside the month (default now)"),
        timeZone: z.string().optional().describe("IANA zone (default: server host zone)")
      }),
      outputSchema: z.object({ result: dateResult }),
      metadata: { group: "date-utillities" },
      handler: async ({ date, timeZone }) => {
        const result = utils.endOfMonth(date, { timeZone });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    parseCron: {
      urlName: "parse-cron",
      title: "Parse Cron Expression",
      description: "Parse a Vixie 5-field cron expression (minute hour dayOfMonth month dayOfWeek): \"*\", numbers, a-b ranges (no wrap), lists, */n and a-b/n steps; JAN–DEC and SUN–SAT names; dayOfWeek 7 = Sunday (\"5-7\" → Fri/Sat/Sun). Returns each field's allowed values plus domRestricted/dowRestricted (Vixie OR-semantics when both restricted). Invalid → statusOk:false with message.",
      inputSchema: z.object({
        expression: z.string().describe("5 whitespace-separated cron fields, e.g. \"*/15 9-17 * * 1-5\"")
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          expression: z.string().optional(),
          minute: z.array(z.number()).optional(),
          hour: z.array(z.number()).optional(),
          dayOfMonth: z.array(z.number()).optional(),
          month: z.array(z.number()).optional(),
          dayOfWeek: z.array(z.number()).optional(),
          domRestricted: z.boolean().optional(),
          dowRestricted: z.boolean().optional()
        })
      }),
      metadata: { group: "date-utillities" },
      handler: async ({ expression }) => {
        const result = utils.parseCron(expression);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    nextRuns: {
      urlName: "next-runs",
      title: "Next Cron Runs (DST-safe)",
      description: "Up to 1000 upcoming fire times of a cron expression in an IANA zone — DST-correct: labels inside a spring-forward gap never fire; a repeated fall-back label fires once at the EARLIER instant; Vixie dom/dow OR-semantics honored. Defaults: after=now, count=5. Impossible expressions (Feb 31) return zero runs with an explanatory message.",
      inputSchema: z.object({
        expression: z.string().describe("Vixie 5-field cron expression"),
        timeZone: z.string().optional().describe("IANA zone the schedule runs in (default: server host zone)"),
        count: z.number().int().min(1).max(1000).optional().default(5).describe("How many fire times (default 5)"),
        after: z.union([z.string(), z.number()]).optional().describe("Search start (default now). Bare ISO = wall time in timeZone")
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          expression: z.string(),
          timeZone: z.string(),
          runs: z.array(z.object({ iso: z.string(), epochMs: z.number(), local: localParts }))
        })
      }),
      metadata: { group: "date-utillities" },
      handler: async ({ expression, timeZone, count, after }) => {
        const result = utils.nextRuns(expression, timeZone, count, { after });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    // SEMVER (mission #8, 2026-12-18) — node-semver-compatible precedence &
    // range matching; contracts documented in docs/semver-utils.md.
    parseVersion: {
      urlName: "parse-version",
      title: "Parse Semver Version",
      description: "Strict semver.org parse (optional single leading \"v\"/\"=\"). Enforces no-leading-zero numeric identifiers, valid prerelease/build dot-lists. Returns normalized version (no build), components, prerelease identifiers (as strings) and build metadata. Invalid → statusOk:false, never throws.",
      inputSchema: z.object({
        version: z.union([z.string(), z.number()]).describe("Version string, e.g. \"1.2.3-beta.1+build.5\" or \"v1.2.3\"")
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          version: z.string().optional().describe("Normalized (no build metadata)"),
          raw: z.string().optional(),
          major: z.number().optional(),
          minor: z.number().optional(),
          patch: z.number().optional(),
          prerelease: z.array(z.string()).optional(),
          build: z.array(z.string()).optional()
        })
      }),
      metadata: { group: "semver-utillities" },
      handler: async ({ version }) => {
        const result = utils.parseVersion(version);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    compareVersions: {
      urlName: "compare-versions",
      title: "Compare Semver Versions",
      description: "Canonical semver precedence (spec §11): numeric major/minor/patch; a release outranks its prereleases; prerelease identifiers compare left-to-right — numeric identifiers < alphanumeric, numbers by value, strings by ASCII; longer identifier sets outrank their prefix. Build metadata is IGNORED (1.0.0+a == 1.0.0+b). → result: -1|0|1.",
      inputSchema: z.object({
        a: z.union([z.string(), z.number()]).describe("Left version"),
        b: z.union([z.string(), z.number()]).describe("Right version")
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          result: z.number().int().min(-1).max(1).optional().describe("-1 | 0 | 1")
        })
      }),
      metadata: { group: "semver-utillities" },
      handler: async ({ a, b }) => {
        const result = utils.compareVersions(a, b);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    satisfiesRange: {
      urlName: "satisfies-range",
      title: "Satisfies Semver Range",
      description: "node-semver range matching: ^ ~ > >= < <= = comparators, x-ranges (* x X and omitted parts), AND-by-space, union with \"||\", hyphen ranges \"A - B\". Prerelease rule: a version with a prerelease satisfies a set ONLY if a comparator in that set has a prerelease on the SAME major.minor.patch tuple (1.2.3-beta ∈ \">=1.2.3-alpha <1.3.0\" but NOT in \"^1.2.3\"; 1.0.0-beta ∉ \"*\"). Malformed version OR range → statusOk:false (fail-closed, never a silent false).",
      inputSchema: z.object({
        version: z.union([z.string(), z.number()]).describe("Version to test"),
        range: z.string().describe("Range, e.g. \"^1.2.3 || ~2.0.0\", \"1.2 - 2.3.4\", \">=1.2.3-alpha <1.3.0\"")
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          satisfied: z.boolean().optional()
        })
      }),
      metadata: { group: "semver-utillities" },
      handler: async ({ version, range }) => {
        const result = utils.satisfiesRange(version, range);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    coerceVersion: {
      urlName: "coerce-version",
      title: "Coerce Version String",
      description: "Extract the first version-shaped substring from arbitrary text (\"release v2\" → 2.0.0, \"version 1.2\" → 1.2.0, \"2.2.3-rc.2\" → 2.2.3-rc.2), padding missing components with 0. A prerelease is kept only when all three numeric parts are present; build metadata dropped; no digits → statusOk:false.",
      inputSchema: z.object({
        input: z.union([z.string(), z.number()]).describe("Arbitrary string (or number) to coerce")
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          version: z.string().optional(),
          raw: z.string().optional()
        })
      }),
      metadata: { group: "semver-utillities" },
      handler: async ({ input }) => {
        const result = utils.coerceVersion(input);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    incrementVersion: {
      urlName: "increment-version",
      title: "Increment Semver Version",
      description: "node-semver inc semantics: release ∈ major|minor|patch|premajor|preminor|prepatch|prerelease with optional prerelease identifier. Prerelease + major/minor/patch drops the prerelease WITHOUT bumping (1.2.3-beta→major→1.0.0). prerelease on a release bumps patch first (1.2.3→1.2.4-beta.0 with identifier); same identifier bumps the trailing number (1.2.3-beta.1→1.2.3-beta.2); different identifier restarts the counter (→1.2.3-alpha.0). Build metadata dropped.",
      inputSchema: z.object({
        version: z.union([z.string(), z.number()]).describe("Version to bump"),
        release: z.enum(["major", "minor", "patch", "premajor", "preminor", "prepatch", "prerelease"]).describe("Release type"),
        identifier: z.string().optional().describe("Prerelease identifier (e.g. \"beta\"); must match [0-9A-Za-z-]+")
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          version: z.string().optional()
        })
      }),
      metadata: { group: "semver-utillities" },
      handler: async ({ version, release, identifier }) => {
        const result = utils.incrementVersion(version, release, { identifier });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    // ============================================================
    // MISSION #11 (2026-12-18): codecs, regex extract, number/table/color/jwt
    // ============================================================

    // --- STRING: codecs + regex extraction
    base64UrlEncode: {
      urlName: "base64-url-encode",
      title: "Base64url Encode",
      description: "RFC 4648 §5 base64url encode (URL-safe alphabet -/_, no padding — the JWT convention). Input read as UTF-8 (or any Buffer encoding name).",
      inputSchema: z.object({
        str: z.string().describe("Text to encode"),
        encoding: z.string().optional().describe("Input encoding (default utf8)")
      }),
      outputSchema: z.object({ result: z.string() }),
      metadata: { group: "string-utillities" },
      handler: async ({ str, encoding }) => {
        const result = utils.base64UrlEncode(str, encoding ?? "utf8");
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    base64UrlDecode: {
      urlName: "base64-url-decode",
      title: "Base64url Decode",
      description: "Strict base64url decode to UTF-8. Rejects standard-base64 chars (+/), impossible lengths; accepts optional trailing padding. Throws (isError) on invalid input rather than returning garbage.",
      inputSchema: z.object({ str: z.string().describe("base64url string") }),
      outputSchema: z.object({ result: z.string() }),
      metadata: { group: "string-utillities" },
      handler: async ({ str }) => {
        const result = utils.base64UrlDecode(str);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    hexEncode: {
      urlName: "hex-encode",
      title: "Hex Encode",
      description: "UTF-8 text → lowercase hex (base16).",
      inputSchema: z.object({ str: z.string() }),
      outputSchema: z.object({ result: z.string() }),
      metadata: { group: "string-utillities" },
      handler: async ({ str }) => {
        const result = utils.hexEncode(str);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    hexDecode: {
      urlName: "hex-decode",
      title: "Hex Decode",
      description: "Strict hex decode (even length, hex digits only) → UTF-8 text. Throws (isError) on invalid input.",
      inputSchema: z.object({ str: z.string() }),
      outputSchema: z.object({ result: z.string() }),
      metadata: { group: "string-utillities" },
      handler: async ({ str }) => {
        const result = utils.hexDecode(str);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    base32Encode: {
      urlName: "base32-encode",
      title: "Base32 Encode",
      description: "RFC 4648 §6 base32 encode (A-Z 2-7). Padding on by default; {padding:false} for the unpadded variant.",
      inputSchema: z.object({
        str: z.string(),
        padding: z.boolean().optional().describe("Pad with = to a multiple of 8 (default true)")
      }),
      outputSchema: z.object({ result: z.string() }),
      metadata: { group: "string-utillities" },
      handler: async ({ str, padding }) => {
        const result = utils.base32Encode(str, { padding: padding ?? true });
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    base32Decode: {
      urlName: "base32-decode",
      title: "Base32 Decode",
      description: "Strict base32 decode (case-insensitive, optional padding). Rejects non-alphabet chars and impossible group sizes 1/3/6. Throws (isError) on invalid input.",
      inputSchema: z.object({ str: z.string() }),
      outputSchema: z.object({ result: z.string() }),
      metadata: { group: "string-utillities" },
      handler: async ({ str }) => {
        const result = utils.base32Decode(str);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    extractRegexAll: {
      urlName: "extract-regex-all",
      title: "Extract All Regex Matches",
      description: "Every regex match with position, numbered captures and named groups. Flags default \"g\" (global is forced). Invalid pattern → { matches: [], count: 0, error } instead of a throw.",
      inputSchema: z.object({
        str: z.string().describe("Text to scan"),
        pattern: z.string().describe("Regex source (JS syntax)"),
        flags: z.string().optional().describe("Regex flags (default \"g\"; e.g. \"gi\")")
      }),
      outputSchema: z.object({
        result: z.object({
          matches: z.array(z.object({
            match: z.string(),
            index: z.number(),
            captures: z.array(z.any()).optional(),
            groups: z.record(z.string(), z.any()).optional()
          })),
          count: z.number(),
          error: z.string().optional()
        })
      }),
      metadata: { group: "string-utillities" },
      handler: async ({ str, pattern, flags }) => {
        const result = utils.extractRegexAll(str, pattern, flags ?? "g");
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    // --- NUMBER: Intl formatting/parsing (never throws; statusOk envelopes)
    formatNumber: {
      urlName: "format-number",
      title: "Format Number (Intl)",
      description: "Locale-aware number formatting via Intl.NumberFormat: styles decimal|percent|currency|unit, notation (compact/scientific), sign/grouping/fraction-digit control. Never throws — { statusOk:false, message } on bad value/options.",
      inputSchema: z.object({
        value: z.union([z.string(), z.number()]).describe("Finite number or numeric string"),
        locale: z.string().optional().describe("BCP-47 locale (default en-US)"),
        style: z.enum(["decimal", "percent", "currency", "unit"]).optional(),
        currency: z.string().optional().describe("ISO 4217 code, for style=currency"),
        unit: z.string().optional().describe("e.g. \"kilometer\", for style=unit"),
        notation: z.enum(["standard", "scientific", "engineering", "compact"]).optional(),
        signDisplay: z.enum(["auto", "never", "always", "exceptZero"]).optional(),
        useGrouping: z.boolean().optional(),
        minimumFractionDigits: z.number().optional(),
        maximumFractionDigits: z.number().optional()
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          formatted: z.string().optional(),
          number: z.number().optional(),
          locale: z.string().optional()
        })
      }),
      metadata: { group: "number-utillities" },
      handler: async ({ value, ...opts }) => {
        const result = utils.formatNumber(value, opts);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    parseNumber: {
      urlName: "parse-number",
      title: "Parse Number (Intl locale)",
      description: "Parse a locale-formatted plain number string (inverse of formatNumber decimal style): strips locale group separator, maps decimal separator, accepts sign/scientific/U+2212. Percent/currency text and non-ASCII digits are REJECTED, never misread. Never throws.",
      inputSchema: z.object({
        value: z.union([z.string(), z.number()]),
        locale: z.string().optional().describe("BCP-47 locale (default en-US)")
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          number: z.number().optional(),
          locale: z.string().optional()
        })
      }),
      metadata: { group: "number-utillities" },
      handler: async ({ value, locale }) => {
        const result = utils.parseNumber(value, locale ? { locale } : {});
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    // --- TABLE: toCsv (parse-csv inverse) / markdown / plain table
    toCsv: {
      urlName: "to-csv",
      title: "To CSV",
      description: "Array of objects or arrays → RFC-4180 CSV (parse-csv's exact inverse: quote only when needed, internal quotes doubled; custom delimiter/escape line up with parse-csv). Object columns = first-seen key order unless `columns`. Non-array → \"\".",
      inputSchema: z.object({
        rows: z.array(z.any()).describe("Objects (or arrays) to serialize"),
        columns: z.array(z.string()).optional().describe("Column order (object rows)"),
        delimiter: z.string().optional().describe("Default ,"),
        quote: z.string().optional().describe("Default \\\""),
        escape: z.string().optional().describe("Default \\\" (doubling); other chars use escape+quote sequences"),
        header: z.boolean().optional().describe("Emit header row for object rows (default true)"),
        lineEnding: z.string().optional().describe("Default \\n; use \\r\\n for strict spreadsheets")
      }),
      outputSchema: z.object({ result: z.string() }),
      metadata: { group: "table-utillities" },
      handler: async (args) => {
        const result = utils.toCsv(args.rows, args);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    toMarkdownTable: {
      urlName: "to-markdown-table",
      title: "To Markdown Table",
      description: "Array of objects or arrays → GitHub-flavored-Markdown pipe table (pipes escaped, cell newlines → <br>). Empty/non-array input → \"\".",
      inputSchema: z.object({
        rows: z.array(z.any()),
        columns: z.array(z.string()).optional(),
        header: z.boolean().optional()
      }),
      outputSchema: z.object({ result: z.string() }),
      metadata: { group: "table-utillities" },
      handler: async (args) => {
        const result = utils.toMarkdownTable(args.rows, args);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    formatTable: {
      urlName: "format-table",
      title: "Format Plain Table",
      description: "Array of objects or arrays → plain-text aligned monospace table (dashed header rule; maxWidth clips cells with an ellipsis). Empty/non-array → \"\".",
      inputSchema: z.object({
        rows: z.array(z.any()),
        columns: z.array(z.string()).optional(),
        header: z.boolean().optional(),
        padding: z.number().optional().describe("Spaces between columns (default 1)"),
        maxWidth: z.number().optional().describe("Clip cells (0/off = unlimited)")
      }),
      outputSchema: z.object({ result: z.string() }),
      metadata: { group: "table-utillities" },
      handler: async (args) => {
        const result = utils.formatTable(args.rows, args);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    // --- COLOR: conversion + WCAG contrast
    colorConvert: {
      urlName: "color-convert",
      title: "Color Convert",
      description: "Parse hex (#RGB/#RGBA/#RRGGBB/#RRGGBBAA), rgb()/rgba(), hsl()/hsla() (comma or space syntax, percent channels) → rgb, hsl, hex (alpha appended only when a<1) and canonical css strings. Out-of-range channels clamp. Never throws — statusOk:false on garbage.",
      inputSchema: z.object({ color: z.string().describe("CSS color string") }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          rgb: z.object({ r: z.number(), g: z.number(), b: z.number(), a: z.number() }).optional(),
          hsl: z.object({ h: z.number(), s: z.number(), l: z.number() }).optional(),
          hex: z.string().optional(),
          css: z.object({ hex: z.string(), rgb: z.string(), hsl: z.string() }).optional()
        })
      }),
      metadata: { group: "color-utillities" },
      handler: async ({ color }) => {
        const result = utils.colorConvert(color);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },
    contrastRatio: {
      urlName: "contrast-ratio",
      title: "WCAG Contrast Ratio",
      description: "WCAG 2.x contrast ratio (L1+0.05)/(L2+0.05) between two colors, plus both relative luminances and the AA/AAA normal/large pass flags (4.5/3.0/7.0/4.5). Never throws.",
      inputSchema: z.object({
        foreground: z.string().describe("Any parseable color string"),
        background: z.string()
      }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          ratio: z.number().optional(),
          luminance: z.object({ foreground: z.number(), background: z.number() }).optional(),
          wcag: z.object({
            AA_normal: z.boolean(), AA_large: z.boolean(),
            AAA_normal: z.boolean(), AAA_large: z.boolean()
          }).optional()
        })
      }),
      metadata: { group: "color-utillities" },
      handler: async ({ foreground, background }) => {
        const result = utils.contrastRatio(foreground, background);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    // --- JWT: decode-only inspection
    decodeJwt: {
      urlName: "decode-jwt",
      title: "Decode JWT",
      description: "DECODE-ONLY: split a JWT, base64url+JSON decode header/payload, format iat/exp/nbf claims, flag expired (when exp present). NO signature verification, NO secrets — decoded payload is UNTRUSTED (result says unverified:true). Malformed → statusOk:false, never throws.",
      inputSchema: z.object({ token: z.string().describe("header.payload.signature string") }),
      outputSchema: z.object({
        result: z.object({
          statusOk: z.boolean(),
          message: z.string().optional(),
          unverified: z.boolean().optional(),
          header: z.record(z.string(), z.any()).optional(),
          payload: z.record(z.string(), z.any()).optional(),
          signature: z.string().optional(),
          claimsFormatted: z.record(z.string(), z.any()).optional(),
          expired: z.boolean().optional()
        })
      }),
      metadata: { group: "jwt-utillities" },
      handler: async ({ token }) => {
        const result = utils.decodeJwt(token);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    },

    // --- FS: permission-gated tree
    tree: {
      urlName: "tree",
      title: "Directory Tree",
      description: "Permission-gated (r) directory tree, nested and dirs-first sorted, paths relative to root with forward slashes. depth caps recursion (capped dirs flagged truncated), maxEntries caps the walk, excludedDirs skips names, includeFiles/includeSizes control content. Symlinks skipped (no link-escape). Denied Access Error outside grants.",
      inputSchema: z.object({
        root: z.string().describe("Directory to enumerate (needs read permission)"),
        depth: z.number().optional().describe("Max levels (default unlimited)"),
        includeFiles: z.boolean().optional().describe("Default true"),
        includeSizes: z.boolean().optional().describe("Add byte sizes to file entries (default false)"),
        excludedDirs: z.array(z.string()).optional().describe("Directory names to skip"),
        maxEntries: z.number().optional().describe("Total entry cap (default 1000)")
      }),
      outputSchema: z.object({
        result: z.object({
          root: z.string(),
          entries: z.array(z.any()),
          entryCount: z.number(),
          truncated: z.boolean(),
          error: z.string().optional()
        })
      }),
      metadata: { group: "fs-directory-utillities" },
      handler: async (args) => {
        const result = await utils.tree(args);
        return { content: [{ type: "text", text: JSON.stringify({ result }) }] };
      }
    }
  };

  return mcpTools;
}