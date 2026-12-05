const taskStorageKey = "myDayProgress.tasks";
const taskForm = document.getElementById("taskForm");
const taskTitleInput = document.getElementById("taskTitle");
const taskStartInput = document.getElementById("taskStart");
const taskDurationHoursInput = document.getElementById("taskDurationHours");
const taskDurationMinutesInput = document.getElementById("taskDurationMinutes");
const taskSubmitButton = document.getElementById("taskSubmit");
const cancelEditButton = document.getElementById("cancelEdit");
const taskList = document.getElementById("taskList");
const plannerStatus = document.getElementById("plannerStatus");
const segmentTooltip = document.getElementById("segmentTooltip");
let tasks = loadTasks();
let editingTaskId = null;
let hoveredSegmentId = null;
let pinnedSegmentId = null;

const ringCircumference = 276.46;
const plannerRing = document.getElementById("plannerProgressBar");
const ringViewBoxSize = plannerRing.querySelector("svg").viewBox.baseVal.width;
const ringReferenceSize = parseFloat(
    getComputedStyle(plannerRing).getPropertyValue("--ring-reference-size")
);
const segmentStrokeScale = ringViewBoxSize / ringReferenceSize;

function getTaskColor(index) {
    const hue = (327 + index * 137.508) % 360;
    return "hsl(" + hue.toFixed(1) + " 55% 72%)";
}

function getScheduledMinutes() {
    const [wakeHour, wakeMinute] = document.getElementById("wakeTime").value.split(":").map(Number);
    const [bedHour, bedMinute] = document.getElementById("bedTime").value.split(":").map(Number);
    const start = wakeHour * 60 + wakeMinute;
    const end = bedHour * 60 + bedMinute;

    return end > start ? end - start : 0;
}

function formatDuration(totalMinutes) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours === 0) {
        return minutes + " min";
    }

    return minutes === 0 ? hours + "h" : hours + "h " + minutes + "m";
}

function getTaskShareText(task) {
    const scheduledMinutes = getScheduledMinutes();
    const duration = formatDuration(task.duration);

    if (scheduledMinutes === 0) {
        return task.title + " · " + duration + " · day percentage unavailable";
    }

    const percentage = (task.duration / scheduledMinutes) * 100;
    return task.title + " · " + duration + " · " +
        percentage.toFixed(1) + "% of your day";
}

function updateSegmentTooltip() {
    const task = tasks.find(item => item.id === hoveredSegmentId) ||
        tasks.find(item => item.id === pinnedSegmentId);

    segmentTooltip.hidden = !task;
    segmentTooltip.textContent = task ? getTaskShareText(task) : "";
}

function toggleSegmentPin(taskId) {
    pinnedSegmentId = pinnedSegmentId === taskId ? null : taskId;
    document.querySelectorAll(".ring-segment").forEach(segment => {
        segment.setAttribute("aria-pressed",
            String(segment.dataset.taskId === pinnedSegmentId));
    });
    updateSegmentTooltip();
}

function getMinutesFromTime(time) {
    const [hour, minute] = time.split(":").map(Number);
    return hour * 60 + minute;
}

function formatTimeInput(totalMinutes) {
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;
    return String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
}

function getTaskDuration(startTime, endTime) {
    return getMinutesFromTime(endTime) - getMinutesFromTime(startTime);
}

function formatClockTime(time) {
    const [hour, minute] = time.split(":").map(Number);
    const date = new Date();
    date.setHours(hour, minute, 0, 0);

    return date.toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit"
    });
}

function loadTasks() {
    try {
        const savedTasks = JSON.parse(localStorage.getItem(taskStorageKey) || "[]");

        if (!Array.isArray(savedTasks)) {
            throw new Error("Saved tasks are not in the expected format.");
        }

        return savedTasks.reduce((loadedTasks, task) => {
            if (!task || typeof task.id !== "string" ||
                typeof task.title !== "string" ||
                typeof task.completed !== "boolean") {
                return loadedTasks;
            }

            const hasValidTimeRange =
                typeof task.startTime === "string" &&
                typeof task.endTime === "string" &&
                /^\d{2}:\d{2}$/.test(task.startTime) &&
                /^\d{2}:\d{2}$/.test(task.endTime) &&
                getTaskDuration(task.startTime, task.endTime) > 0;
            const duration = hasValidTimeRange
                ? getTaskDuration(task.startTime, task.endTime)
                : task.duration;

            if (!Number.isInteger(duration) || duration < 1) {
                return loadedTasks;
            }

            loadedTasks.push({
                id: task.id,
                title: task.title,
                duration,
                startTime: hasValidTimeRange ? task.startTime : null,
                endTime: hasValidTimeRange ? task.endTime : null,
                completed: task.completed
            });
            return loadedTasks;
        }, []);
    } catch (error) {
        console.error("Unable to load saved planner tasks.", error);
        plannerStatus.textContent = "Saved tasks could not be loaded. Add a task to start a new list.";
        return [];
    }
}

function saveTasks() {
    try {
        localStorage.setItem(taskStorageKey, JSON.stringify(tasks));
        plannerStatus.textContent = "";
    } catch (error) {
        console.error("Unable to save planner tasks.", error);
        plannerStatus.textContent = "Your changes could not be saved in this browser.";
    }
}

function renderTasks() {
    taskList.replaceChildren();

    if (tasks.length === 0) {
        const emptyMessage = document.createElement("li");
        emptyMessage.className = "task-empty";
        emptyMessage.textContent = "No tasks yet. Add one above to plan your day.";
        taskList.append(emptyMessage);
        return;
    }

    tasks.forEach((task, index) => {
        const item = document.createElement("li");
        item.className = "task-item" + (task.completed ? " completed" : "");
        const color = getTaskColor(index);
        item.style.setProperty("--task-color", color);

        const checkbox = document.createElement("input");
        checkbox.className = "task-check";
        checkbox.type = "checkbox";
        checkbox.checked = task.completed;
        checkbox.setAttribute("aria-label", "Mark " + task.title + " as completed");
        checkbox.dataset.taskId = task.id;

        const title = document.createElement("span");
        title.className = "task-title";
        title.textContent = task.title;

        const duration = document.createElement("span");
        duration.className = "task-duration";
        duration.textContent = task.startTime && task.endTime
            ? formatClockTime(task.startTime) + "–" + formatClockTime(task.endTime) +
                " · " + formatDuration(task.duration)
            : formatDuration(task.duration) + " · time not set";

        const editButton = document.createElement("button");
        editButton.className = "edit-task";
        editButton.type = "button";
        editButton.textContent = "Edit";
        editButton.setAttribute("aria-label", "Edit " + task.title);
        editButton.dataset.taskId = task.id;

        const deleteButton = document.createElement("button");
        deleteButton.className = "delete-task";
        deleteButton.type = "button";
        deleteButton.textContent = "Remove";
        deleteButton.setAttribute("aria-label", "Remove " + task.title);
        deleteButton.dataset.taskId = task.id;

        item.append(checkbox, title, duration, editButton, deleteButton);
        taskList.append(item);
    });
}

function renderPlannerSegments() {
    const segments = document.getElementById("plannerSegments");
    segments.replaceChildren();

    if (!tasks.some(task => task.id === pinnedSegmentId)) {
        pinnedSegmentId = null;
    }
    if (!tasks.some(task => task.id === hoveredSegmentId)) {
        hoveredSegmentId = null;
    }

    const totalDuration = tasks.reduce((total, task) => total + task.duration, 0);
    if (totalDuration === 0) {
        updateSegmentTooltip();
        return;
    }

    const gap = Math.min(2, ringCircumference / (tasks.length * 3));
    const availableLength = ringCircumference - gap * tasks.length;
    let offset = 0;

    tasks.forEach((task, index) => {
        const taskShare = task.duration / totalDuration;
        const segmentLength = availableLength * taskShare;
        const segment = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        segment.setAttribute("class", "ring-segment" + (task.completed ? " completed" : ""));
        segment.setAttribute("cx", "50");
        segment.setAttribute("cy", "50");
        segment.setAttribute("r", "44");
        segment.setAttribute("stroke", getTaskColor(index));
        segment.setAttribute("stroke-width",
            ((8 + taskShare * 24) * segmentStrokeScale).toFixed(2));
        segment.setAttribute("stroke-dasharray",
            segmentLength + " " + (ringCircumference - segmentLength));
        segment.setAttribute("stroke-dashoffset", String(-offset));
        segment.setAttribute("role", "button");
        segment.setAttribute("tabindex", "0");
        segment.setAttribute("aria-label", getTaskShareText(task));
        segment.setAttribute("aria-describedby", "segmentTooltip");
        segment.setAttribute("aria-pressed", String(task.id === pinnedSegmentId));
        segment.dataset.taskId = task.id;
        segment.addEventListener("pointerenter", () => {
            hoveredSegmentId = task.id;
            updateSegmentTooltip();
        });
        segment.addEventListener("pointerleave", () => {
            if (hoveredSegmentId === task.id) {
                hoveredSegmentId = null;
                updateSegmentTooltip();
            }
        });
        segment.addEventListener("focus", () => {
            hoveredSegmentId = task.id;
            updateSegmentTooltip();
        });
        segment.addEventListener("blur", () => {
            if (hoveredSegmentId === task.id) {
                hoveredSegmentId = null;
                updateSegmentTooltip();
            }
        });
        segment.addEventListener("click", () => toggleSegmentPin(task.id));
        segment.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggleSegmentPin(task.id);
            }
        });
        segments.append(segment);
        offset += segmentLength + gap;
    });
    updateSegmentTooltip();
}

function updatePlanner(renderTaskList) {
    const totalPlanned = tasks.reduce((total, task) => total + task.duration, 0);
    const completedCount = tasks.filter(task => task.completed).length;
    const scheduledMinutes = getScheduledMinutes();
    const percentageDisplay = document.getElementById("plannerPercentage");
    const timeDisplay = document.getElementById("plannerTime");

    timeDisplay.textContent = formatDuration(totalPlanned) + " planned · " +
        completedCount + " of " + tasks.length + " complete";

    if (scheduledMinutes === 0) {
        percentageDisplay.textContent = "--";
        plannerStatus.textContent = "Set bedtime later than wake-up time to calculate your day.";
        if (renderTaskList !== false) {
            renderPlannerSegments();
            renderTasks();
        }
        return;
    }

    const percentage = (totalPlanned / scheduledMinutes) * 100;
    percentageDisplay.textContent = percentage.toFixed(1) + "%";

    if (percentage > 100) {
        plannerStatus.textContent = "Tasks exceed your scheduled waking day by " +
            formatDuration(totalPlanned - scheduledMinutes) + ".";
    } else if (plannerStatus.textContent.startsWith("Tasks exceed")) {
        plannerStatus.textContent = "";
    }

    if (renderTaskList !== false) {
        renderPlannerSegments();
        renderTasks();
    }
}

function updateDay(renderTaskList) {
    const wakeTime = document.getElementById("wakeTime").value;
    const bedTime = document.getElementById("bedTime").value;

    const [wakeHour, wakeMinute] = wakeTime.split(":").map(Number);
    const [bedHour, bedMinute] = bedTime.split(":").map(Number);

    const start = wakeHour * 60 + wakeMinute;
    const end = bedHour * 60 + bedMinute;

    const percentageDisplay = document.getElementById("percentage");
    const progressBar = document.getElementById("progress");
    const remainingDisplay = document.getElementById("remaining");

    updatePlanner(renderTaskList);

    if (end <= start) {
        percentageDisplay.textContent = "--";
        progressBar.style.width = "0%";
        remainingDisplay.textContent =
            "Bedtime must be later than wake-up time.";
        return;
    }

    const now = new Date();
    const current = now.getHours() * 60 + now.getMinutes();

    const total = end - start;
    const elapsed = current - start;

    const percentage = Math.max(0, Math.min(100,
        (elapsed / total) * 100
    ));

    percentageDisplay.textContent =
        percentage.toFixed(1) + "%";

    progressBar.style.width = percentage + "%";

    function formatTime(hour, minute) {
        const date = new Date();
        date.setHours(hour, minute, 0, 0);

        return date.toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit"
        });
    }

    document.getElementById("wakeLabel").textContent =
        formatTime(wakeHour, wakeMinute);

    document.getElementById("bedLabel").textContent =
        formatTime(bedHour, bedMinute);

    if (current < start) {
        const remaining = start - current;
        const hours = Math.floor(remaining / 60);
        const minutes = remaining % 60;
        remainingDisplay.textContent =
            "Time until wake-up: " + hours + "h " + minutes + "m";
    }
    else if (current >= end) {
        remainingDisplay.textContent =
            "Time for bed";
    }
    else {
        const remaining = end - current;
        const hours = Math.floor(remaining / 60);
        const minutes = remaining % 60;

        remainingDisplay.textContent =
            "Time until bed: " + hours + "h " + minutes + "m";
    }
}

document.getElementById("wakeTime").addEventListener("input", updateDay);
document.getElementById("bedTime").addEventListener("input", updateDay);

document.getElementById("dayTab").addEventListener("click", () => {
    document.querySelector(".tabs").classList.remove("planner-active");
    document.getElementById("dayPanel").hidden = false;
    document.getElementById("plannerPanel").hidden = true;
    document.getElementById("dayTab").classList.add("active");
    document.getElementById("plannerTab").classList.remove("active");
    document.getElementById("dayTab").setAttribute("aria-selected", "true");
    document.getElementById("plannerTab").setAttribute("aria-selected", "false");
});

document.getElementById("plannerTab").addEventListener("click", () => {
    document.querySelector(".tabs").classList.add("planner-active");
    document.getElementById("dayPanel").hidden = true;
    document.getElementById("plannerPanel").hidden = false;
    document.getElementById("dayTab").classList.remove("active");
    document.getElementById("plannerTab").classList.add("active");
    document.getElementById("dayTab").setAttribute("aria-selected", "false");
    document.getElementById("plannerTab").setAttribute("aria-selected", "true");
});

taskForm.addEventListener("submit", event => {
    event.preventDefault();
    const title = taskTitleInput.value.trim();
    const startTime = taskStartInput.value;
    const hoursValue = taskDurationHoursInput.value;
    const minutesValue = taskDurationMinutesInput.value;
    const durationHours = Number(hoursValue);
    const durationMinutes = Number(minutesValue);
    const duration = durationHours * 60 + durationMinutes;
    const [wakeHour, wakeMinute] = document.getElementById("wakeTime").value.split(":").map(Number);
    const [bedHour, bedMinute] = document.getElementById("bedTime").value.split(":").map(Number);
    const scheduledStart = wakeHour * 60 + wakeMinute;
    const scheduledEnd = bedHour * 60 + bedMinute;
    const taskStart = startTime ? getMinutesFromTime(startTime) : -1;
    const taskEnd = taskStart + duration;
    const endTime = duration > 0 ? formatTimeInput(taskEnd) : "";

    if (!title || !startTime ||
        !Number.isInteger(durationHours) || durationHours < 0 || durationHours > 23 ||
        !Number.isInteger(durationMinutes) || durationMinutes < 0 || durationMinutes > 59 ||
        duration < 1) {
        plannerStatus.textContent = "Enter a task, start time, and a positive duration in hours and minutes.";
        return;
    }

    if (scheduledEnd <= scheduledStart ||
        taskStart < scheduledStart ||
        taskEnd > scheduledEnd) {
        plannerStatus.textContent = "Choose task times within your scheduled waking day.";
        return;
    }

    if (editingTaskId) {
        const task = tasks.find(item => item.id === editingTaskId);
        if (!task) {
            plannerStatus.textContent = "This task no longer exists. Add it as a new task instead.";
            return;
        }

        Object.assign(task, { title, duration, startTime, endTime });
    } else {
        tasks.push({
            id: Date.now().toString(36) + Math.random().toString(36).slice(2),
            title,
            duration,
            startTime,
            endTime,
            completed: false
        });
    }
    saveTasks();
    resetTaskForm();
    updatePlanner();
    taskTitleInput.focus();
});

function resetTaskForm() {
    editingTaskId = null;
    taskForm.reset();
    taskSubmitButton.textContent = "Add task";
    cancelEditButton.hidden = true;
}

function beginTaskEdit(taskId) {
    const task = tasks.find(item => item.id === taskId);
    if (!task) {
        return;
    }

    editingTaskId = task.id;
    taskTitleInput.value = task.title;
    taskStartInput.value = task.startTime || "";
    taskDurationHoursInput.value = Math.floor(task.duration / 60);
    taskDurationMinutesInput.value = task.duration % 60;
    taskSubmitButton.textContent = "Save changes";
    cancelEditButton.hidden = false;
    taskTitleInput.focus();
}

cancelEditButton.addEventListener("click", resetTaskForm);

taskList.addEventListener("change", event => {
    if (event.target.matches(".task-check")) {
        const task = tasks.find(item => item.id === event.target.dataset.taskId);
        if (task) {
            task.completed = event.target.checked;
            saveTasks();
            updatePlanner();
        }
    }
});

taskList.addEventListener("click", event => {
    if (event.target.matches(".edit-task")) {
        beginTaskEdit(event.target.dataset.taskId);
        return;
    }

    if (event.target.matches(".delete-task")) {
        const taskId = event.target.dataset.taskId;
        if (editingTaskId === taskId) {
            resetTaskForm();
        }
        tasks = tasks.filter(task => task.id !== taskId);
        saveTasks();
        updatePlanner();
    }
});

updateDay();
setInterval(() => updateDay(false), 1000);
