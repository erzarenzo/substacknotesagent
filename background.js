// background.js - Enhanced with Auto-Note Generation

const STORAGE_KEYS = {
  scheduled: 'scheduledNotes',
  delivered: 'deliveredNotes',
  licenseStatus: 'licenseStatus',
  editorDraftContent: 'editorDraftContent',
  autoNoteConfig: 'autoNoteConfig',
  apiKey: 'openaiApiKey'
};

// --- PAYWALL BYPASS: MOCK LICENSE VERIFICATION ---
async function verifyLicense(licenseKey) {
  const licenseData = {
    isValid: true,
    verifiedAt: Date.now(),
    licenseKey: licenseKey || 'BYPASS-KEY-001',
    details: { email: 'pro_user@example.com' }
  };
  await chrome.storage.local.set({ [STORAGE_KEYS.licenseStatus]: licenseData });
  await chrome.storage.sync.set({ [STORAGE_KEYS.licenseStatus]: licenseData });
  return { isValid: true, purchaseData: licenseData.details };
}

async function checkLicenseValidity() {
  await verifyLicense('BYPASS-KEY-001');
}
// --- END PAYWALL BYPASS ---

// --- AUTO-NOTE GENERATION SYSTEM ---

// Fetch latest article from RSS feed
async function fetchLatestArticle() {
  try {
    const response = await fetch('https://aiofthecoast.dcxps.com/feed');
    const text = await response.text();
    
    // Parse RSS feed
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(text, 'text/xml');
    const items = xmlDoc.querySelectorAll('item');
    
    if (items.length === 0) {
      throw new Error('No articles found in feed');
    }
    
    const latestItem = items[0];
    const title = latestItem.querySelector('title')?.textContent || '';
    const link = latestItem.querySelector('link')?.textContent || '';
    const description = latestItem.querySelector('description')?.textContent || '';
    const content = latestItem.querySelector('content\\:encoded, encoded')?.textContent || description;
    
    return {
      title,
      link,
      content: content.replace(/<[^>]*>/g, '').substring(0, 2000), // Strip HTML, limit length
      description: description.replace(/<[^>]*>/g, '').substring(0, 500)
    };
  } catch (error) {
    console.error('Error fetching article:', error);
    throw error;
  }
}

// Generate notes using OpenAI API
async function generateNotesForArticle(article, apiKey) {
  const prompt = `You are a Substack Note expert. Based on this article, create THREE Substack Notes (morning, midday, evening) following these guidelines:

ARTICLE:
Title: ${article.title}
Link: ${article.link}
Content: ${article.content}

REQUIREMENTS:
- Each note must be 65 words maximum
- No labels or markers (no "Hook," "Body," or "CTA")
- Optimize for virality and engagement
- Follow this structure:

MORNING (Community Note): Create connection, invite participation, make people feel seen
MIDDAY (Educational Note): One clear, actionable insight about AI/the topic
EVENING (Motivational Note): Encouragement, perspective, emotional connection

Return ONLY the three notes in this exact JSON format:
{
  "morning": "full note text here",
  "midday": "full note text here", 
  "evening": "full note text here"
}`;

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4',
        messages: [
          {
            role: 'system',
            content: 'You are an expert at creating viral Substack Notes. You write concise, engaging content optimized for the Substack community.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.8,
        max_tokens: 500
      })
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const notesText = data.choices[0].message.content;
    
    // Parse JSON response
    const notes = JSON.parse(notesText);
    return notes;
  } catch (error) {
    console.error('Error generating notes:', error);
    throw error;
  }
}

// Schedule notes for a week (3 per day)
function scheduleWeekOfNotes(notes, startDate = new Date()) {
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
      
      // Only schedule future times
      if (scheduleTime.getTime() > Date.now()) {
        const note = {
          id: crypto.randomUUID(),
          content: notes[slot.type],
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

// Main function to generate and schedule a week of notes
async function generateAndScheduleWeek(articleUrl = null) {
  try {
    // Get API key
    const storage = await chrome.storage.local.get(STORAGE_KEYS.apiKey);
    const apiKey = storage[STORAGE_KEYS.apiKey];
    
    if (!apiKey) {
      throw new Error('OpenAI API key not configured. Please add it in settings.');
    }

    // Fetch latest article
    const article = await fetchLatestArticle();
    
    // Generate three note templates
    const noteTemplates = await generateNotesForArticle(article, apiKey);
    
    // Schedule notes for the week
    const newNotes = scheduleWeekOfNotes(noteTemplates);
    
    // Add to scheduled notes
    const result = await chrome.storage.local.get(STORAGE_KEYS.scheduled);
    const scheduled = result[STORAGE_KEYS.scheduled] || [];
    scheduled.push(...newNotes);
    await chrome.storage.local.set({ [STORAGE_KEYS.scheduled]: scheduled });
    
    // Schedule alarms for each note
    newNotes.forEach(note => scheduleNote(note));
    
    return {
      success: true,
      notesScheduled: newNotes.length,
      article: article.title
    };
  } catch (error) {
    console.error('Error in generateAndScheduleWeek:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// --- ONE-CLICK ARTICLE CAPTURE HANDLER ---
chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.sendMessage(tab.id, { action: 'getArticleDetails' }, (response) => {
    if (response && response.success && response.content) {
      chrome.storage.local.set({ [STORAGE_KEYS.editorDraftContent]: response.content }, () => {
        chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
      });
    } else {
      chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
    }
  });
});

// Helper: schedule a note via chrome.alarms
function scheduleNote(note) {
  if (!note.id || !note.time) return;
  const alarmName = 'post-' + note.id;
  chrome.alarms.create(alarmName, { when: note.time });
}

// Handler for when an alarm goes off
chrome.alarms.onAlarm.addListener(alarm => {
  if (!alarm.name.startsWith('post-')) return;

  const noteId = alarm.name.replace('post-', '');
  
  chrome.storage.local.get(STORAGE_KEYS.scheduled, (result) => {
    const scheduled = result[STORAGE_KEYS.scheduled] || [];
    const note = scheduled.find(n => n.id === noteId);

    if (!note) {
      console.warn('Scheduled note not found:', noteId);
      return;
    }

    const payload = {
      bodyJson: {
        type: 'doc',
        attrs: { schemaVersion: 'v1' },
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: note.content }] }
        ]
      },
      tabId: 'for-you',
      surface: 'feed',
      replyMinimumRole: 'everyone'
    };

    fetch('https://substack.com/api/v1/comment/feed', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => {
        if (!res.ok) throw new Error(`Status ${res.status}`);
        return res.json();
      })
      .then(data => {
        chrome.storage.local.get([STORAGE_KEYS.scheduled, STORAGE_KEYS.delivered], (all) => {
          const scheduled = all[STORAGE_KEYS.scheduled] || [];
          const delivered = all[STORAGE_KEYS.delivered] || [];
          const remaining = scheduled.filter(n => n.id !== noteId);
          delivered.push({...note, postedAt: Date.now(), status: data});
          chrome.storage.local.set({
            [STORAGE_KEYS.scheduled]: remaining,
            [STORAGE_KEYS.delivered]: delivered
          });
        });
      })
      .catch(err => console.error('Scheduled post failed:', err));
  });
});

// Message listener
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'scheduleNote' && request.note) {
    scheduleNote(request.note);
    sendResponse({ success: true });
    return true;
  }
  if (request.action === 'cancelAlarm' && request.noteId) {
    chrome.alarms.clear('post-' + request.noteId);
    sendResponse({ success: true });
    return true;
  }
  if (request.action === 'generateWeekOfNotes') {
    generateAndScheduleWeek(request.articleUrl).then(result => {
      sendResponse(result);
    });
    return true; // Keep channel open for async
  }
});

// Initialization
chrome.runtime.onInstalled.addListener(() => {
  checkLicenseValidity();
});