# QuQu Translate

> A lightweight Chrome translation extension for Chinese users, supporting multiple free APIs.

## Features

- **Select-to-translate**: Highlight text on any webpage to see a floating translate button, click to translate instantly
- **Right-click menu**: Select text and right-click "QuQu Translate" to translate
- **Translation history**: All translations are saved automatically for vocabulary learning
- **Multi-API fallback**: Translates via MyMemory by default, with optional Baidu API support
- **Long text support**: Automatically splits long paragraphs into chunks for translation
- **Clean white theme**: Minimalist design with smooth animations

## APIs

| API | Free Tier | Key Required | China Accessible |
|-----|-----------|-------------|-----------------|
| [MyMemory](https://mymemory.translated.net/) | 500 chars/request | No | Yes |
| [Baidu Translate](https://fanyi-api.baidu.com/) | 500K chars/month | Yes (free) | Yes |

## Install

### From Source

1. Clone this repo:
   ```bash
   git clone https://github.com/your-username/ququ-translate.git
   ```

2. Open Chrome, go to `chrome://extensions/`

3. Enable **Developer mode** (top right)

4. Click **Load unpacked** and select the `translation` folder

### Configure Baidu API (Optional)

1. Register at [fanyi-api.baidu.com](https://fanyi-api.baidu.com/) (free, 500K chars/month)
2. Get your App ID and API Key
3. In the extension popup, go to **Settings** tab
4. Enter your App ID and API Key, click **Save**

## Usage

- **Select text** on any page → floating button appears → click to translate
- **Right-click** selected text → choose "QuQu Translate"
- **Click the extension icon** → type text directly to translate
- **History tab** → search, copy, or click any entry to re-translate

## File Structure

```
ququ-translate/
├── manifest.json        # Chrome extension manifest (MV3)
├── background.js        # Service worker: API calls, history, context menu
├── content.js           # Content script: floating button, translation bubble
├── content.css          # Floating button & bubble styles
├── popup.html           # Extension popup UI
├── popup.js             # Popup logic: translate, history, settings
├── popup.css            # Popup styles (white theme)
└── icons/               # Extension icons (16/48/128px)
```

## License

MIT
