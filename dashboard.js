// dashboard.js - Enhanced with Auto-Generation

/*
 * NotePilot Dashboard Script Enhancements
 *
 * This file has been modified to support running outside of a Chrome
 * extension context. When loaded as a standalone web page, the native
 * `chrome` APIs (storage, runtime, tabs, alarms) are not available.  To
 * prevent runtime errors and preserve basic functionality, we install a
 * lightweight polyfill for the subset of the Chrome APIs used in this
 * dashboard.  The polyfill persists data in `localStorage` and stubs
 * messaging APIs.  When the extension is running in a real Chrome
 * environment the native APIs are used instead.
 */

// ---------------------------------------------------------------------------
// Chrome API polyfill
// ---------------------------------------------------------------------------
(() => {
  // Only install the polyfill if chrome is not defined.  In an extension
  // context the real APIs exist and should not be overridden.
  if (typeof window.chrome === 'undefined' || !chrome.storage) {
    const STORAGE_NAMESPACE = 'notepilot-storage';

    // Helper functions to read/write a single blob from localStorage.  All
    // extension keys are stored together to minimise storage churn.  If you
    // wish to reset the data manually, clear the `STORAGE_NAMESPACE` item in
    // localStorage.
    function readStorage() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_NAMESPACE) || '{}');
      } catch (e) {
        return {};
      }
    }
    function writeStorage(data) {
      localStorage.setItem(STORAGE_NAMESPACE, JSON.stringify(data));
    }

    // Construct a very small subset of the Chrome storage API using
    // localStorage.  All keys are stored at the top level of the single
    // storage object.  Calls mirror the asynchronous shape of the real API.
    const storage = {
      local: {
        /**
         * Retrieve one or more items from storage.  When used with a callback
         * the result is passed asynchronously, mimicking the Chrome API.
         * When no callback is supplied, a Promise is returned.
         */
        get(keys, callback) {
          const performGet = () => {
            const data = readStorage();
            const result = {};
            if (Array.isArray(keys)) {
              keys.forEach(key => {
                result[key] = data[key];
              });
            } else if (typeof keys === 'object' && keys !== null) {
              Object.keys(keys).forEach(key => {
                result[key] = data[key] !== undefined ? data[key] : keys[key];
              });
            } else if (typeof keys === 'string') {
              result[keys] = data[keys];
            } else {
              Object.assign(result, data);
            }
            return result;
          };
          if (typeof callback === 'function') {
            callback(performGet());
          } else {
            return Promise.resolve(performGet());
          }
        },
        /**
         * Store one or more items.  Returns a Promise when no callback is
         * provided.  The Promise resolves after the data has been written.
         */
        set(obj, callback) {
          const performSet = () => {
            const data = readStorage();
            Object.assign(data, obj);
            writeStorage(data);
          };
          if (typeof callback === 'function') {
            performSet();
            callback();
          } else {
            performSet();
            return Promise.resolve();
          }
        },
        /**
         * Remove one or more items.  Returns a Promise when no callback is
         * provided.
         */
        remove(keys, callback) {
          const performRemove = () => {
            const data = readStorage();
            (Array.isArray(keys) ? keys : [keys]).forEach(key => {
              delete data[key];
            });
            writeStorage(data);
          };
          if (typeof callback === 'function') {
            performRemove();
            callback();
          } else {
            performRemove();
            return Promise.resolve();
          }
        },
        /**
         * Clear all stored items.  Returns a Promise when no callback is provided.
         */
        clear(callback) {
          const performClear = () => {
            writeStorage({});
          };
          if (typeof callback === 'function') {
            performClear();
            callback();
          } else {
            performClear();
            return Promise.resolve();
          }
        }
      },
      sync: {
        get: (...args) => storage.local.get(...args),
        set: (...args) => storage.local.set(...args),
        remove: (...args) => storage.local.remove(...args),
        clear: (...args) => storage.local.clear(...args)
      }
    };

    // Stub out runtime messaging.  The dashboard uses runtime messaging to
    // delegate work to the background service worker.  When running outside
    // an extension we synthesize the responses directly within this stub.
    const runtime = {
      getURL: path => path,
      sendMessage: (request, callback = () => {}) => {
        const handleGenerateWeek = async () => {
          // Simulate article fetching and note generation.  Use a canned
          // article and dummy notes.  Each note type gets a simple
          // placeholder message.  Scheduling spans the next seven days at
          // fixed times (09:00, 13:00 and 19:00 local time).  Only future
          // times are kept.
          const article = {
            title: 'Sample article',
            link: 'https://example.com',
            content: 'This is a sample article used when running outside the extension environment.'
          };
          const notes = {
            morning: 'Good morning! Here’s a friendly reminder to check out our latest article and share your thoughts.',
            midday: 'Here’s a quick insight from the article: always stay curious and keep learning! Read more on our site.',
            evening: 'Winding down? Take a moment to reflect on today’s journey and prepare for tomorrow’s adventures.'
          };
          // Helper to schedule notes for the next seven days
          function scheduleWeekOfNotes(noteTemplates, startDate = new Date()) {
            const scheduledNotes = [];
            const timeSlots = [
              { hour: 9, minute: 0, type: 'morning' },   // 9:00 AM
              { hour: 13, minute: 0, type: 'midday' },   // 1:00 PM
              { hour: 19, minute: 0, type: 'evening' }   // 7:00 PM
            ];
            for (let day = 0; day < 7; day++) {
              timeSlots.forEach(slot => {
                const scheduleTime = new Date(startDate);
                scheduleTime.setDate(scheduleTime.getDate() + day);
                scheduleTime.setHours(slot.hour, slot.minute, 0, 0);
                if (scheduleTime.getTime() > Date.now()) {
                  const note = {
                    id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).slice(2),
                    content: noteTemplates[slot.type],
                    time: scheduleTime.getTime(),
                    createdAt: Date.now(),
                    type: slot.type,
                    day: day + 1
                  };
                  scheduledNotes.push(note);
                }
              });
            }
            return scheduledNotes;
          }
          const newNotes = scheduleWeekOfNotes(notes);
          // Persist notes into storage.scheduled
          storage.local.get('scheduledNotes', result => {
            const scheduled = result['scheduledNotes'] || [];
            scheduled.push(...newNotes);
            storage.local.set({ scheduledNotes: scheduled }, () => {
              // Return success response similar to background script
              callback({ success: true, notesScheduled: newNotes.length, article: article.title });
            });
          });
        };
        const handleScheduleNote = () => {
          const note = request.note;
          storage.local.get('scheduledNotes', result => {
            const scheduled = result['scheduledNotes'] || [];
            scheduled.push(note);
            storage.local.set({ scheduledNotes: scheduled }, () => callback({ success: true }));
          });
        };
        const handleCancelAlarm = () => {
          const noteId = request.noteId;
          storage.local.get('scheduledNotes', result => {
            const scheduled = (result['scheduledNotes'] || []).filter(n => n.id !== noteId);
            storage.local.set({ scheduledNotes: scheduled }, () => callback({ success: true }));
          });
        };
        switch (request.action) {
          case 'generateWeekOfNotes':
            handleGenerateWeek();
            break;
          case 'scheduleNote':
            handleScheduleNote();
            break;
          case 'cancelAlarm':
            handleCancelAlarm();
            break;
          case 'postNote':
            // Immediate posting is not supported outside of the extension; pretend success
            callback({ success: true, data: {} });
            break;
          default:
            callback({ success: false, error: 'Unsupported action in standalone mode' });
        }
      }
    };
    // Mark this runtime as a stub so other code can detect standalone mode.
    runtime.isStub = true;

    // Tabs API stub.  The dashboard uses tabs.query to locate a Substack
    // Notes tab when posting immediately.  Outside of the extension there
    // are no tabs, so return an empty array.
    const tabs = {
      query: (queryInfo, callback = () => {}) => {
        callback([]);
      },
      sendMessage: (tabId, message, callback = () => {}) => {
        callback({ success: true });
      }
    };

    // Expose our stubs on the global chrome object
    window.chrome = { storage, runtime, tabs };
  }
})();

const STORAGE_KEYS = {
  scheduled: 'scheduledNotes',
  delivered: 'deliveredNotes',
  licenseStatus: 'licenseStatus',
  editorDraftContent: 'editorDraftContent',
  apiKey: 'openaiApiKey',
  settings: 'userSettings'
};

let calendarMonth = new Date().getMonth();
let calendarYear = new Date().getFullYear();

// Utility functions
function formatTime(timestamp) {
  if (!timestamp) {
    return 'Not scheduled';
  }
  const date = new Date(timestamp);
  return date.toLocaleString();
}

function showToast(message, duration = 3000) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), duration);
}

// Auto-generate week of notes
document.getElementById('generate-week-btn')?.addEventListener('click', async () => {
  const btn = document.getElementById('generate-week-btn');
  const status = document.getElementById('generation-status');
  
  // Check if API key is set.  When running in standalone (polyfilled) mode
  // chrome.runtime.isStub will be true.  In that case we bypass the API
  // key requirement because note generation is simulated locally.  When
  // running inside the extension the API key must be configured.
  const apiKeyCheck = await chrome.storage.local.get(STORAGE_KEYS.apiKey);
  const isStub = chrome.runtime && chrome.runtime.isStub;
  if (!apiKeyCheck[STORAGE_KEYS.apiKey] && !isStub) {
    showToast('Please add your OpenAI API key in Settings first!');
    document.getElementById('settings')?.click();
    return;
  }
  
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating...';
  status.style.display = 'block';
  status.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Fetching latest article and generating notes...';
  
  chrome.runtime.sendMessage({ action: 'generateWeekOfNotes' }, (response) => {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-robot"></i> Generate Week of Notes';
    
    if (response.success) {
      status.innerHTML = `<i class="fas fa-check-circle"></i> Success! ${response.notesScheduled} notes scheduled for "${response.article}"`;
      status.style.color = '#22c55e';
      showToast(`${response.notesScheduled} notes scheduled successfully!`);
      renderList();
      renderUpcomingNotes();
      renderStats();
      renderCalendarWrapper();
    } else {
      status.innerHTML = `<i class="fas fa-exclamation-circle"></i> Error: ${response.error}`;
      status.style.color = '#dc3545';
      showToast('Failed to generate notes. Check console for details.');
    }
  });
});

// Schedule note
function scheduleNote(note) {
  chrome.runtime.sendMessage({ action: 'scheduleNote', note }, (response) => {
    if (response && response.success) {
      renderList();
      renderUpcomingNotes();
      renderStats();
      renderCalendarWrapper();
    }
  });
}

// Post note immediately
function postNoteImmediately(note) {
  // In a real extension environment we look for a Substack Notes tab
  // and send a message to post the note.  When running outside of
  // Chrome (e.g. as a standalone web page) there are no tabs.  In
  // stubbed mode we short‑circuit and treat the post as successful
  // without requiring a Substack tab to be open.
  const isStub = chrome.runtime && chrome.runtime.isStub;
  if (isStub) {
    // Directly invoke the postNote action on the runtime stub.  The
    // stubbed sendMessage will return a successful response to
    // simulate posting.  We then move the note from scheduled to
    // delivered to reflect immediate publishing.
    chrome.runtime.sendMessage({ action: 'postNote', note }, (response) => {
      if (response && response.success) {
        chrome.storage.local.get([STORAGE_KEYS.scheduled, STORAGE_KEYS.delivered], (all) => {
          const scheduled = all[STORAGE_KEYS.scheduled] || [];
          const delivered = all[STORAGE_KEYS.delivered] || [];
          const remaining = scheduled.filter(n => n.id !== note.id);
          delivered.push({ ...note, postedAt: Date.now(), status: response.data });
          chrome.storage.local.set({
            [STORAGE_KEYS.scheduled]: remaining,
            [STORAGE_KEYS.delivered]: delivered
          }, () => {
            renderList();
            renderStats();
            showToast('Note posted successfully!');
          });
        });
      } else {
        showToast('Failed to post note');
      }
    });
    return;
  }
  // Otherwise query for an existing Substack Notes tab and send a
  // message via the content script.  If no tab is found, prompt the
  // user to open Substack Notes first.
  chrome.tabs.query({ url: ["*://substack.com/home*", "*://substack.com/notes*"] }, (tabs) => {
    if (tabs.length === 0) {
      showToast("Please open a Substack Notes tab first!");
      return;
    }
    const targetTab = tabs[0];
    chrome.tabs.sendMessage(targetTab.id, { action: 'postNote', note }, (response) => {
      if (chrome.runtime.lastError) {
        showToast(`Error: ${chrome.runtime.lastError.message}`);
        return;
      }
      if (response && response.success) {
        chrome.storage.local.get([STORAGE_KEYS.scheduled, STORAGE_KEYS.delivered], (all) => {
          const scheduled = all[STORAGE_KEYS.scheduled] || [];
          const delivered = all[STORAGE_KEYS.delivered] || [];
          const remaining = scheduled.filter(n => n.id !== note.id);
          delivered.push({...note, postedAt: Date.now(), status: response.data});
          chrome.storage.local.set({
            [STORAGE_KEYS.scheduled]: remaining,
            [STORAGE_KEYS.delivered]: delivered
          }, () => {
            renderList();
            renderStats();
            showToast('Note posted successfully!');
          });
        });
      } else {
        showToast('Failed to post note');
      }
    });
  });
}

// Schedule from editor
document.getElementById('add-schedule')?.addEventListener('click', () => {
  const editor = document.getElementById('editor');
  const scheduleTime = document.getElementById('scheduleTime');
  const content = editor.innerText.trim();
  
  if (!content) {
    showToast('Note content cannot be empty');
    return;
  }
  
  if (!scheduleTime.value) {
    showToast('Please select a date and time');
    return;
  }
  
  const time = new Date(scheduleTime.value).getTime();
  if (time <= Date.now()) {
    showToast('Please select a future date and time');
    return;
  }
  
  const newNote = {
    id: crypto.randomUUID(),
    content: content,
    time: time,
    createdAt: Date.now()
  };
  
  chrome.storage.local.get(STORAGE_KEYS.scheduled, (result) => {
    const scheduled = result[STORAGE_KEYS.scheduled] || [];
    scheduled.push(newNote);
    chrome.storage.local.set({ [STORAGE_KEYS.scheduled]: scheduled }, () => {
      scheduleNote(newNote);
      editor.innerText = '';
      scheduleTime.value = '';
      showToast('Note scheduled successfully!');
    });
  });
});

// Post immediately
document.getElementById('post')?.addEventListener('click', () => {
  const editor = document.getElementById('editor');
  const content = editor.innerText.trim();
  
  if (!content) {
    showToast('Note content cannot be empty');
    return;
  }
  
  if (confirm('Post this note immediately to Substack Notes?')) {
    const newNote = {
      id: crypto.randomUUID(),
      content: content,
      time: Date.now(),
      createdAt: Date.now()
    };
    postNoteImmediately(newNote);
    editor.innerText = '';
  }
});

// Save draft (unscheduled note)
document.getElementById('save')?.addEventListener('click', () => {
  const editor = document.getElementById('editor');
  const content = editor.innerText.trim();
  if (!content) {
    showToast('Note content cannot be empty');
    return;
  }
  // Create a draft note without a scheduled time.  The `time` property is
  // intentionally left null so that it can be distinguished from scheduled
  // entries.  Drafts will appear in the drafts list but not in upcoming.
  const draftNote = {
    id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).slice(2),
    content: content,
    time: null,
    createdAt: Date.now()
  };
  chrome.storage.local.get(STORAGE_KEYS.scheduled, (result) => {
    const scheduled = result[STORAGE_KEYS.scheduled] || [];
    scheduled.push(draftNote);
    chrome.storage.local.set({ [STORAGE_KEYS.scheduled]: scheduled }, () => {
      editor.innerText = '';
      showToast('Draft saved successfully!');
      renderList();
      renderUpcomingNotes();
      renderStats();
    });
  });
});

// Delete note - make it globally accessible
window.deleteNote = function(noteId, listKey) {
  if (!confirm('Are you sure you want to delete this note?')) {
    return;
  }
  
  chrome.storage.local.get(listKey, (result) => {
    const list = result[listKey] || [];
    const remaining = list.filter(n => n.id !== noteId);
    chrome.storage.local.set({ [listKey]: remaining }, () => {
      if (listKey === STORAGE_KEYS.scheduled) {
        chrome.runtime.sendMessage({ action: 'cancelAlarm', noteId });
        renderCalendarWrapper();
      }
      renderList();
      renderUpcomingNotes();
      renderStats();
      showToast('Note deleted');
    });
  });
};

// View note modal - make it globally accessible
window.viewNote = function(noteId, listKey) {
  chrome.storage.local.get(listKey, (result) => {
    const list = result[listKey] || [];
    const note = list.find(n => n.id === noteId);
    if (note) {
      const modal = document.getElementById('custom-modal');
      document.getElementById('modal-title').innerText = 'View Note';
      document.getElementById('modal-label').innerText = 'Content';
      const input = document.getElementById('modal-input');
      input.value = note.content;
      input.readOnly = true;
      document.getElementById('modal-ok').style.display = 'none';
      modal.style.display = 'flex';
    }
  });
};

// Render lists
function renderList() {
  chrome.storage.local.get([STORAGE_KEYS.scheduled, STORAGE_KEYS.delivered], (result) => {
    const scheduled = result[STORAGE_KEYS.scheduled] || [];
    const delivered = result[STORAGE_KEYS.delivered] || [];

    // Count drafts (notes without a scheduled time) and scheduled items separately.
    const drafts = scheduled.filter(n => !n.time);
    const scheduledWithTime = scheduled.filter(n => n.time);
    document.getElementById('drafts-count').innerText = `${drafts.length} saved`;
    document.getElementById('published-count').innerText = `${delivered.length} total`;
    document.getElementById('calendar-count').innerText = `${scheduledWithTime.length} scheduled`;

    const draftsList = document.getElementById('drafts-list');
    const publishedList = document.getElementById('published-list');

    if (draftsList) {
      draftsList.innerHTML = '';
      // Sort drafts by time; treat null times as infinitely far in the future so they
      // appear after scheduled items.  This prevents NaN comparisons when time
      // is undefined.
      scheduled.sort((a, b) => ((a.time || Number.MAX_SAFE_INTEGER) - (b.time || Number.MAX_SAFE_INTEGER))).forEach(note => {
        const li = document.createElement('li');
        li.innerHTML = `
          <div class="note-content">
            <div class="note-title">${note.content.substring(0, 80)}...</div>
            <div class="note-time">${note.time ? 'Scheduled: ' + formatTime(note.time) : 'Draft'}</div>
            ${note.type ? `<span class="badge ${note.type}">${note.type}</span>` : ''}
          </div>
          <div class="note-actions">
            <button class="secondary-button" onclick="viewNote('${note.id}', '${STORAGE_KEYS.scheduled}')">
              <i class="fas fa-eye"></i>
            </button>
            <button class="danger-button" onclick="deleteNote('${note.id}', '${STORAGE_KEYS.scheduled}')">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        `;
        draftsList.appendChild(li);
      });
    }

    if (publishedList) {
      publishedList.innerHTML = '';
      delivered.sort((a, b) => b.postedAt - a.postedAt).forEach(note => {
        const li = document.createElement('li');
        li.innerHTML = `
          <div class="note-content">
            <div class="note-title">${note.content.substring(0, 80)}...</div>
            <div class="note-time">Posted: ${formatTime(note.postedAt)}</div>
          </div>
          <div class="note-actions">
            <button class="secondary-button" onclick="viewNote('${note.id}', '${STORAGE_KEYS.delivered}')">
              <i class="fas fa-eye"></i>
            </button>
            <button class="danger-button" onclick="deleteNote('${note.id}', '${STORAGE_KEYS.delivered}')">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        `;
        publishedList.appendChild(li);
      });
    }
  });
}

// Render upcoming notes in sidebar
function renderUpcomingNotes() {
  chrome.storage.local.get(STORAGE_KEYS.scheduled, (result) => {
    const scheduled = result[STORAGE_KEYS.scheduled] || [];
    const upcoming = scheduled
      // Only include notes that have a scheduled time in the future.  Drafts
      // without a time are excluded from the upcoming list.
      .filter(n => n.time && n.time > Date.now())
      .sort((a, b) => a.time - b.time)
      .slice(0, 5);
    
    document.getElementById('upcoming-count').innerText = upcoming.length;
    
    const list = document.getElementById('upcoming-list');
    if (list) {
      list.innerHTML = '';
      
      if (upcoming.length === 0) {
        list.innerHTML = '<li style="padding: 16px; text-align: center; color: var(--muted);">No upcoming posts</li>';
        return;
      }
      
      upcoming.forEach(note => {
        const li = document.createElement('li');
        li.innerHTML = `
          <div class="upcoming-title">${note.content.substring(0, 60)}...</div>
          <div class="upcoming-meta">
            <i class="fas fa-clock"></i> ${formatTime(note.time)}
            ${note.type ? `<span class="badge ${note.type}">${note.type}</span>` : ''}
          </div>
          <div class="upcoming-actions">
            <button onclick="viewNote('${note.id}', '${STORAGE_KEYS.scheduled}')">
              <i class="fas fa-eye"></i> View
            </button>
            <button onclick="deleteNote('${note.id}', '${STORAGE_KEYS.scheduled}')">
              <i class="fas fa-trash"></i> Delete
            </button>
          </div>
        `;
        list.appendChild(li);
      });
    }
  });
}

// Render stats
function renderStats() {
  chrome.storage.local.get(STORAGE_KEYS.delivered, (result) => {
    const delivered = result[STORAGE_KEYS.delivered] || [];
    const now = Date.now();
    const weekAgo = now - (7 * 24 * 60 * 60 * 1000);
    const monthAgo = now - (30 * 24 * 60 * 60 * 1000);
    
    const thisWeek = delivered.filter(n => n.postedAt >= weekAgo).length;
    const thisMonth = delivered.filter(n => n.postedAt >= monthAgo).length;
    
    document.getElementById('stat-week').innerText = `${thisWeek} posts`;
    document.getElementById('stat-month').innerText = `${thisMonth} posts`;
    document.getElementById('stat-total').innerText = `${delivered.length} posts`;
  });
}

// Summary card clicks
function setupSummaryCardClicks() {
  document.getElementById('drafts-summary')?.addEventListener('click', () => {
    const card = document.getElementById('drafts-list-card');
    const published = document.getElementById('published-list-card');
    const calendar = document.getElementById('calendar-card');
    if (card) {
      card.style.display = card.style.display === 'none' ? 'block' : 'none';
      if (published) published.style.display = 'none';
      if (calendar) calendar.style.display = 'none';
      if (card.style.display === 'block') renderList();
    }
  });
  
  document.getElementById('published-summary')?.addEventListener('click', () => {
    const card = document.getElementById('published-list-card');
    const drafts = document.getElementById('drafts-list-card');
    const calendar = document.getElementById('calendar-card');
    if (card) {
      card.style.display = card.style.display === 'none' ? 'block' : 'none';
      if (drafts) drafts.style.display = 'none';
      if (calendar) calendar.style.display = 'none';
      if (card.style.display === 'block') renderList();
    }
  });
  
  document.getElementById('calendar-summary')?.addEventListener('click', () => {
    const card = document.getElementById('calendar-card');
    const drafts = document.getElementById('drafts-list-card');
    const published = document.getElementById('published-list-card');
    if (card) {
      if (drafts) drafts.style.display = 'none';
      if (published) published.style.display = 'none';
      card.style.display = card.style.display === 'none' ? 'block' : 'none';
      if (card.style.display === 'block') {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        renderCalendarWrapper();
      }
    }
  });
}

// Calendar wrapper
function renderCalendarWrapper() {
  if (typeof renderCalendar === 'function') {
    chrome.storage.local.get([STORAGE_KEYS.scheduled, STORAGE_KEYS.delivered], (all) => {
      const publishedDates = (all[STORAGE_KEYS.delivered] || []).map(n => new Date(n.postedAt).toISOString());
      // Filter out drafts without a scheduled time to avoid populating the
      // calendar with invalid dates.  Only notes with a numeric `time`
      // property should be included.
      const scheduledDates = (all[STORAGE_KEYS.scheduled] || [])
        .filter(n => n.time)
        .map(n => new Date(n.time).toISOString());
      renderCalendar('calendar-container', publishedDates, scheduledDates);
    });
  }
}

// Auto-save
function setupAutoSave() {
  const editor = document.getElementById('editor');
  const autoSaveKey = 'editorDraft';

  chrome.storage.local.get(autoSaveKey, (result) => {
    if (result[autoSaveKey]) {
      editor.innerText = result[autoSaveKey];
    }
  });

  editor.addEventListener('input', () => {
    clearTimeout(editor.saveTimer);
    editor.saveTimer = setTimeout(() => {
      chrome.storage.local.set({ [autoSaveKey]: editor.innerText });
    }, 500);
  });
}

// Word/char count
function updateWordCount() {
  const editor = document.getElementById('editor');
  const counter = document.getElementById('word-char-count');
  
  editor.addEventListener('input', () => {
    const text = editor.innerText.trim();
    const words = text ? text.split(/\s+/).length : 0;
    const chars = text.length;
    counter.innerText = `${words} words · ${chars} chars`;
  });
}

// ---------------------------------------------------------------------------
// Editor toolbar actions
//
// The compose toolbar allows basic rich‑text operations on the contenteditable
// editor.  Where available we leverage the (deprecated) execCommand API
// because it is widely supported in browsers and simple to use.  In
// unsupported environments the calls will silently fail.  For inserting
// hyperlinks, images and emojis we prompt the user for input and insert
// minimal HTML at the caret position.

function initEditorToolbar() {
  const editor = document.getElementById('editor');
  if (!editor) return;

  // Helper to execute commands and refocus the editor
  function runCommand(cmd, value = null) {
    editor.focus();
    try {
      document.execCommand(cmd, false, value);
    } catch (e) {
      // Ignore errors from execCommand in unsupported environments
    }
  }
  // Insert arbitrary HTML at the current caret position
  function insertHTML(html) {
    editor.focus();
    try {
      document.execCommand('insertHTML', false, html);
    } catch (e) {
      // Fallback: append at the end
      editor.innerHTML += html;
    }
  }
  // Bold
  document.getElementById('bold')?.addEventListener('click', () => runCommand('bold'));
  // Italic
  document.getElementById('italic')?.addEventListener('click', () => runCommand('italic'));
  // Undo
  document.getElementById('undo')?.addEventListener('click', () => runCommand('undo'));
  // Redo
  document.getElementById('redo')?.addEventListener('click', () => runCommand('redo'));
  // Clear editor
  document.getElementById('clear')?.addEventListener('click', () => {
    if (confirm('Clear the editor?')) {
      editor.innerHTML = '';
      updateWordCount();
    }
  });
  // Link insertion
  document.getElementById('link')?.addEventListener('click', () => {
    const url = prompt('Enter the URL for the link:');
    if (!url) return;
    const selection = document.getSelection();
    const text = selection && selection.toString().trim() ? selection.toString() : url;
    const html = `<a href="${url}" target="_blank">${text}</a>`;
    insertHTML(html);
  });
  // Image insertion
  document.getElementById('image')?.addEventListener('click', () => {
    const url = prompt('Enter the image URL:');
    if (!url) return;
    const html = `<img src="${url}" alt="Image" style="max-width:100%; height:auto;">`;
    insertHTML(html);
  });
  // Emoji insertion
  document.getElementById('emoji')?.addEventListener('click', () => {
    const emoji = prompt('Enter an emoji or short text to insert:');
    if (!emoji) return;
    insertHTML(emoji);
  });
  // Font size buttons
  const sizeButtons = document.querySelectorAll('.font-size-btn');
  sizeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      sizeButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const size = btn.getAttribute('data-size');
      if (size) {
        editor.style.fontSize = `${size}px`;
      }
    });
  });
}

// Load captured content
async function loadAutoDraft() {
  const editor = document.getElementById('editor');
  if (!editor) return;

  return new Promise(resolve => {
    chrome.storage.local.get(STORAGE_KEYS.editorDraftContent, (result) => {
      const draft = result[STORAGE_KEYS.editorDraftContent];
      if (draft) {
        editor.innerText = draft;
        editor.focus();
        chrome.storage.local.remove(STORAGE_KEYS.editorDraftContent, resolve);
      } else {
        resolve();
      }
    });
  });
}

// Settings modal
document.getElementById('settings')?.addEventListener('click', () => {
  const modal = document.getElementById('settings-modal');
  modal.style.display = 'flex';
  
  // Load current settings
  chrome.storage.local.get([STORAGE_KEYS.apiKey, STORAGE_KEYS.settings], (result) => {
    const apiKeyInput = document.getElementById('openai-api-key');
    if (apiKeyInput) {
      apiKeyInput.value = result[STORAGE_KEYS.apiKey] || '';
    }
    const settings = result[STORAGE_KEYS.settings] || {};
    const autoSaveToggle = document.getElementById('auto-save-toggle');
    const themeSelect = document.getElementById('theme-select');
    if (autoSaveToggle) autoSaveToggle.checked = settings.autoSave !== false;
    if (themeSelect) themeSelect.value = settings.theme || 'system';
  });
});

document.getElementById('settings-save-btn')?.addEventListener('click', () => {
  const apiKeyInput = document.getElementById('openai-api-key');
  const autoSaveToggle = document.getElementById('auto-save-toggle');
  const themeSelect = document.getElementById('theme-select');
  
  const apiKey = apiKeyInput ? apiKeyInput.value : '';
  const settings = {
    autoSave: autoSaveToggle ? autoSaveToggle.checked : true,
    theme: themeSelect ? themeSelect.value : 'system'
  };
  
  chrome.storage.local.set({
    [STORAGE_KEYS.apiKey]: apiKey,
    [STORAGE_KEYS.settings]: settings
  }, () => {
    showToast('Settings saved successfully!');
    applyTheme(settings.theme);
  });
});

document.getElementById('settings-modal-close')?.addEventListener('click', () => {
  document.getElementById('settings-modal').style.display = 'none';
});

document.getElementById('settings-modal-close-btn')?.addEventListener('click', () => {
  document.getElementById('settings-modal').style.display = 'none';
});

// Theme toggle
function applyTheme(theme) {
  if (theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else if (theme === 'light') {
    document.documentElement.removeAttribute('data-theme');
  } else {
    // System default
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }
}

document.getElementById('theme-toggle')?.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  const newTheme = current === 'dark' ? 'light' : 'dark';
  applyTheme(newTheme);
  
  chrome.storage.local.get(STORAGE_KEYS.settings, (result) => {
    const settings = result[STORAGE_KEYS.settings] || {};
    settings.theme = newTheme;
    chrome.storage.local.set({ [STORAGE_KEYS.settings]: settings });
  });
});

// Modal close handlers
document.getElementById('modal-close')?.addEventListener('click', () => {
  document.getElementById('custom-modal').style.display = 'none';
});

document.getElementById('modal-cancel')?.addEventListener('click', () => {
  document.getElementById('custom-modal').style.display = 'none';
});

// Export data
document.getElementById('export-btn')?.addEventListener('click', () => {
  chrome.storage.local.get([STORAGE_KEYS.scheduled, STORAGE_KEYS.delivered], (result) => {
    const data = {
      scheduled: result[STORAGE_KEYS.scheduled] || [],
      delivered: result[STORAGE_KEYS.delivered] || [],
      exportedAt: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `notepilot-export-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Data exported successfully!');
  });
});

// Reset settings
document.getElementById('reset-btn')?.addEventListener('click', () => {
  if (confirm('Are you sure you want to reset all settings? This cannot be undone.')) {
    chrome.storage.local.clear(() => {
      showToast('All settings reset!');
      setTimeout(() => location.reload(), 1000);
    });
  }
});

// Initialize
window.addEventListener('load', async () => {
  await loadAutoDraft();
  renderList();
  renderUpcomingNotes();
  renderStats();
  setupAutoSave();
  setupSummaryCardClicks();
  updateWordCount();

  // Initialize the editor toolbar once the DOM is ready.  This sets up
  // formatting controls such as bold/italic, link insertion, image insertion,
  // emoji insertion, font size toggles and clearing the editor.
  initEditorToolbar();
  
  // Load and apply theme
  chrome.storage.local.get(STORAGE_KEYS.settings, (result) => {
    const settings = result[STORAGE_KEYS.settings] || {};
    applyTheme(settings.theme || 'system');
  });
});