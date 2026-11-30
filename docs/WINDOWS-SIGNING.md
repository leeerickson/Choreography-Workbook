# Signing the Windows app

Unsigned, Windows shows **"Windows protected your PC"** the first time someone runs the app. Signed, it shows your
name as the publisher. The **Windows build** workflow signs automatically as soon as the GitHub secrets below exist.
Until then it keeps building unsigned copies, so nothing breaks while you set this up.

It signs three things: the app itself (`Choreographers Workbook.exe`, before it goes into the installer), the installer
and the portable `.exe`. The **Check the signatures** step in the build log lists each file and who signed it.

## Option A: Azure Artifact Signing (recommended)

Microsoft's own signing service, formerly called Trusted Signing. It costs about $10 a month and there's no hardware
token. Microsoft's guide: [Set up signing integrations](https://learn.microsoft.com/en-us/azure/artifact-signing/how-to-signing-integrations).

1. **Azure account.** Sign up at portal.azure.com and create a subscription (pay as you go is fine).
2. **Artifact Signing account.** In the portal, create an *Artifact Signing* (Trusted Signing) account. Pick a region and
   note its **endpoint**, for example `https://eus.codesigning.azure.net/` for East US.
3. **Identity validation.** In the account, start an identity validation for **Public Trust**. Microsoft checks the
   business or person the certificate is for; this can take a few business days. Which kinds of identity it accepts
   depends on your country, so check what the portal offers you.
4. **Certificate profile.** When the validation is approved, create a certificate profile of type **Public Trust** and
   note its **name**.
5. **A login for GitHub.** In *Microsoft Entra ID → App registrations*, register an app (any name, such as
   "Choreographers Workbook signing"). Note its **Application (client) ID** and **Directory (tenant) ID**, then under
   *Certificates & secrets* create a **client secret** and copy its value.
6. **Permission.** Back in the Artifact Signing account, open *Access control (IAM)* and give that app the role
   **Artifact Signing Certificate Profile Signer** (it may be listed as *Trusted Signing Certificate Profile Signer*).
7. **GitHub secrets.** In the repository on GitHub: *Settings → Secrets and variables → Actions → New repository
   secret*. Add these six:

   | Secret | Value |
   | --- | --- |
   | `AZURE_TENANT_ID` | Directory (tenant) ID |
   | `AZURE_CLIENT_ID` | Application (client) ID |
   | `AZURE_CLIENT_SECRET` | The client secret's value |
   | `AZURE_SIGNING_ENDPOINT` | The endpoint, e.g. `https://eus.codesigning.azure.net/` |
   | `AZURE_SIGNING_ACCOUNT` | The Artifact Signing account name |
   | `AZURE_CERT_PROFILE` | The certificate profile name |

8. Run **Windows build** from the Actions tab. The release notes say the downloads are code-signed.

## Option B: a certificate file (.pfx)

If you already have a code-signing certificate as a `.pfx` file and its password:

1. Turn the file into text: in PowerShell, run
   `[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\to\certificate.pfx")) | Set-Clipboard`
2. Add two repository secrets: `WINDOWS_CERTIFICATE_PFX` (paste the text) and `WINDOWS_CERTIFICATE_PASSWORD`.

Most certificate companies no longer hand out `.pfx` files; they keep the key on a USB token or in their own cloud
service. Those need that company's signing tool instead. If yours does, say which company and the workflow can be
adapted.

## Good to know

- **SmartScreen reputation.** A signature shows your name straight away, but Windows can still show a SmartScreen
  notice for a while until enough people have downloaded the app. Signing is what lets that reputation build up.
- **Keep the secrets secret.** Anyone with them can sign software in your name. GitHub never shows a secret again
  after you save it, and the workflow never prints them.
- **Mac and iPhone** are signed separately with an Apple Developer account.
