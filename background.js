// Background service worker for the Chrome extension
console.log('Background service worker loaded')

// Extension installation event
chrome.runtime.onInstalled.addListener(details => {
  console.log('Extension installed:', details.reason)

  if (details.reason === 'install') {
    // Set default storage values
    chrome.storage.sync.set({
      extensionEnabled: true,
      clickCount: 0
    })
  }
})

// Handle extension icon click
chrome.action.onClicked.addListener(tab => {
  console.log('Extension icon clicked on tab:', tab.url)
})

// Listen for messages from popup or content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Message received:', request)

  if (request.action === 'getStatus') {
    sendResponse({ status: 'Background script is running' })
  }

  if (request.action === 'pageLoaded') {
    console.log('Page loaded notification from content script:', {
      url: request.url,
      timestamp: new Date(request.timestamp).toISOString(),
      tabId: sender.tab?.id
    })

    // Verify the setting was applied
    chrome.contentSettings.javascript.get(
      {
        primaryUrl: request.url
      },
      details => {
        console.log('Current JavaScript setting for', request.url, ':', details)
      }
    )
  }

  // Add handler to check blocking status
  if (request.action === 'checkBlocking') {
    chrome.contentSettings.javascript.get(
      {
        primaryUrl: request.url
      },
      details => {
        console.log('JavaScript setting for', request.url, ':', details)
        if (details) {
          sendResponse({
            blocked: details.setting === 'block',
            setting: details.setting,
            source: details.source
          })
        } else {
          sendResponse({
            blocked: false,
            setting: undefined,
            source: undefined,
            error: 'No details returned from contentSettings API'
          })
        }
      }
    )
    return true // Keep message channel open for async response
  }

  // Add handler to manually apply blocking
  if (request.action === 'applyBlocking') {
    const domain = request.domain
    chrome.contentSettings.javascript.set(
      {
        primaryPattern: `https://${domain}/*`,
        setting: 'block'
      },
      () => {
        if (chrome.runtime.lastError) {
          console.error(
            `Failed to block JavaScript on ${domain}:`,
            chrome.runtime.lastError
          )
        } else {
          console.log(
            `✅ JavaScript blocking rule applied for https://${domain}/*`
          )
        }
      }
    )
  }

  // Add handler to disable blocking
  if (request.action === 'disableBlocking') {
    const domain = request.domain
    chrome.contentSettings.javascript.set(
      {
        primaryPattern: `https://${domain}/*`,
        setting: 'allow'
      },
      () => {
        if (chrome.runtime.lastError) {
          console.error(
            `Failed to remove JavaScript blocking on ${domain}:`,
            chrome.runtime.lastError
          )
        } else {
          console.log(
            `✅ JavaScript blocking rule removed for ${domain}/*`
          )

          // Verify the setting was cleared
          chrome.contentSettings.javascript.get(
            {
              primaryUrl: `https://${domain}/*`
            },
            details => {
              console.log(
                `Current JavaScript setting for ${domain} after clearing:`,
                details
              )
            }
          )
        }
      }
    )
  }

  if (request.action === 'clearRule') {
    const domain = request.domain
    chrome.contentSettings.javascript.clear(
      {
        primaryPattern: `${domain}/*`
      },
      () => {
        if (chrome.runtime.lastError) {
          console.error(
            `Failed to clear JavaScript rule on ${domain}:`,
            chrome.runtime.lastError
          )
        } else {
          console.log(
            `✅ JavaScript blocking rule cleaned for ${domain}/*`
          )
        }
      }
    )
  }

  return true // Keep the message channel open for async responses
})
