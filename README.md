# Schwamm Live – Web-App-Startseite 1.2 (30.12.2026)
`aufnahme.html` (1.0): Aufnahmefenster für Sprachnachrichten in der normalen Schwamm-Live-Version (ab V261).
**1.2:** Sprachnachrichten aufnehmen, Pop-up-Benachrichtigungen (Web Push, ohne Firebase). **1.1:** Aufforderung zum Installieren sofort beim ersten Start (Android und iPhone). **1.0:** erste Fassung.

Ersetzt die Android-APK. Läuft auf Android, iPhone und PC; lädt Schwamm Live (ab V255).

**Auf eigenen Server legen:** alle Dateien in ein Verzeichnis kopieren, z. B. `https://wiki.schwamm.saarland/`. Voraussetzung: gültiges HTTPS-Zertifikat. Kein PHP, keine Datenbank nötig. `manifest.webmanifest` als `application/manifest+json` ausliefern.

**Erlaubte Adressen** stehen in Schwamm Live (`Index`, `SL_APP_ORIGINS`): `https://wiki.schwamm.saarland` und `https://mthome1996.github.io`. Unter anderen Adressen funktioniert „angemeldet bleiben“ nicht.

**Keine Zugangsdaten enthalten.** Der Zugriff auf Schwamm Live ist durch die Anmeldung geschützt.
