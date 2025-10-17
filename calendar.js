// calendar.js - Simple calendar rendering for dashboard
// Usage: renderCalendar(containerId, publishedDates, scheduledDates)

function renderCalendar(containerId, publishedDates, scheduledDates) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  // Get current month/year
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startDay = firstDay.getDay();

  // Prepare sets for fast lookup
  const publishedSet = new Set(publishedDates.map(d => d.slice(0, 10)));
  const scheduledSet = new Set(scheduledDates.map(d => d.slice(0, 10)));

  let html = `<div class="calendar-header">${now.toLocaleString('default', { month: 'long' })} ${year}</div>`;
  html += '<div class="calendar-grid">';
  html += '<div class="calendar-day">Su</div><div class="calendar-day">Mo</div><div class="calendar-day">Tu</div><div class="calendar-day">We</div><div class="calendar-day">Th</div><div class="calendar-day">Fr</div><div class="calendar-day">Sa</div>';

  // Empty cells before first day
  for (let i = 0; i < startDay; i++) html += '<div class="calendar-cell empty"></div>';

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    let classes = 'calendar-cell';
    let dot = '';
    if (publishedSet.has(dateStr) && scheduledSet.has(dateStr)) {
      classes += ' calendar-both';
      dot = '<span class="calendar-dot calendar-dot-both" title="Published & Scheduled"></span>';
    } else if (publishedSet.has(dateStr)) {
      classes += ' calendar-published';
      dot = '<span class="calendar-dot calendar-dot-published" title="Published"></span>';
    } else if (scheduledSet.has(dateStr)) {
      classes += ' calendar-scheduled';
      dot = '<span class="calendar-dot calendar-dot-scheduled" title="Scheduled"></span>';
    }
    html += `<div class="${classes}">${d}${dot}</div>`;
  }
  html += '</div>';
  container.innerHTML = html;
}
