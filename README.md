# MyDB Workspace

A standalone **PHP + MySQL** local server environment & **AI Database Studio** built with Electron.

## Features
- **Local MySQL Server**: Start/stop a standalone MySQL/MariaDB daemon on any custom port (default `3307`), with system tray persistence.
- **Built-in PHP Server**: Serve PHP websites from your `htdocs` folder on any custom port (default `8080`), with a **Projects** launcher.
- **Database Studio**: Browse databases & tables, visual Create Table & Structure editor, full-height SQL query runner, Insert, Import, and CSV/SQL Export.
- **AI Assistant**: Gemini-powered natural language SQL & schema assistant (`GEMINI_API_KEY`).
- **Customizable UI**: Light, Dark, and System Default themes with 9 accent colors, plus Admin Login & Settings.

## Getting Started (Development)

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Optional — Bundle standalone binaries** (for running without XAMPP):
   - Place portable MariaDB/MySQL in `./mariadb/` (`mariadb/bin/mysqld.exe`, `share/`, `data/mysql/`)
   - Place portable PHP in `./php/` (`php/php.exe`, `php/ext/php_mysqli.dll`, `php/ext/php_pdo_mysql.dll`)
3. **Optional — Enable AI Assistant**:
   ```powershell
   $env:GEMINI_API_KEY="your-gemini-api-key"
   ```
4. **Run in development**:
   ```bash
   npm start
   ```
5. **Build Windows Installer**:
   ```bash
   npm run build
   ```

## License
MIT
