// content.js - handles immediate posting and new article capture

// --- NEW HANDLER FOR ONE-CLICK ARTICLE CAPTURE (START) ---
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getArticleDetails') {
        
        // 1. Try to find the article title using common selectors, falling back to document title
        const titleElement = document.querySelector('h1') || 
                             document.querySelector('h2') ||
                             document.querySelector('main h1');
        
        const title = titleElement ? titleElement.textContent.trim() : document.title.trim();
        const url = window.location.href;
        
        // 2. Format the Note content with the title and URL (Markdown for links)
        const content = `**Article to check out:** ${title}\n\n[Read the full article here](${url})`;

        sendResponse({ success: true, content: content, url: url });
        return true; 
    }
// --- NEW HANDLER FOR ONE-CLICK ARTICLE CAPTURE (END) ---

// --- ORIGINAL POSTING HANDLER (ASSUMED TO BE CORRECT) ---
  if (request.action === 'postNote' && request.note && request.note.content) {
    const text = request.note.content;
    // Build the API payload
    const payload = {
      bodyJson: {
        type: 'doc',
        attrs: { schemaVersion: 'v1' },
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text }]
          }
        ]
      },
      tabId: 'for-you',
      surface: 'feed',
      replyMinimumRole: 'everyone'
    };
    // Call the Substack Notes API
    fetch('https://substack.com/api/v1/comment/feed', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(data => sendResponse({ success: true, data }))
      .catch(err => sendResponse({ success: false, error: err.message }));
  }
  // Keep the message channel open for async response
  return true;
});