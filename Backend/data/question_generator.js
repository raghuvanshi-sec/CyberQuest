const fs = require('fs');
const path = require('path');

// --- Data Sets ---

const ports = [
    { port: "20", service: "FTP Data", desc: "File Transfer Protocol (Data Transfer)" },
    { port: "21", service: "FTP Control", desc: "File Transfer Protocol (Command Control)" },
    { port: "22", service: "SSH", desc: "Secure Shell (Remote Login)" },
    { port: "23", service: "Telnet", desc: "Unencrypted text communications" },
    { port: "25", service: "SMTP", desc: "Simple Mail Transfer Protocol (Email Routing)" },
    { port: "53", service: "DNS", desc: "Domain Name System" },
    { port: "80", service: "HTTP", desc: "Hypertext Transfer Protocol (Web)" },
    { port: "110", service: "POP3", desc: "Post Office Protocol v3 (Email Retrieval)" },
    { port: "143", service: "IMAP", desc: "Internet Message Access Protocol" },
    { port: "443", service: "HTTPS", desc: "HTTP Secure (Encrypted Web)" },
    { port: "3389", service: "RDP", desc: "Remote Desktop Protocol" },
    { port: "445", service: "SMB", desc: "Server Message Block" },
    { port: "3306", service: "MySQL", desc: "MySQL Database" },
    { port: "5432", service: "PostgreSQL", desc: "PostgreSQL Database" },
    { port: "27017", service: "MongoDB", desc: "MongoDB Database" },
    { port: "6379", service: "Redis", desc: "Redis Data Store" },
    { port: "8080", service: "HTTP Alt", desc: "Common alternative for HTTP" },
    { port: "123", service: "NTP", desc: "Network Time Protocol" },
    { port: "161", service: "SNMP", desc: "Simple Network Management Protocol" },
    { port: "69", service: "TFTP", desc: "Trivial File Transfer Protocol" },
    { port: "514", service: "Syslog", desc: "System Logging Protocol" },
    { port: "993", service: "IMAPS", desc: "IMAP over SSL/TLS" },
    { port: "995", service: "POP3S", desc: "POP3 over SSL/TLS" },
    { port: "1194", service: "OpenVPN", desc: "OpenVPN Tunneling" },
    { port: "1433", service: "SQL Server", desc: "Microsoft SQL Server" },
    { port: "1521", service: "Oracle", desc: "Oracle Database" },
    { port: "5900", service: "VNC", desc: "Virtual Network Computing" },
    { port: "88", service: "Kerberos", desc: "Kerberos Authentication" },
    { port: "389", service: "LDAP", desc: "Lightweight Directory Access Protocol" },
    { port: "636", service: "LDAPS", desc: "LDAP over SSL" },
    { port: "1723", service: "PPTP", desc: "Point-to-Point Tunneling Protocol" },
    { port: "5060", service: "SIP", desc: "Session Initiation Protocol (VoIP)" },
    { port: "2049", service: "NFS", desc: "Network File System" },
    { port: "9100", service: "JetDirect", desc: "HP JetDirect Printing" },
    { port: "25565", service: "Minecraft", desc: "Minecraft Server" },
    { port: "27015", service: "Steam", desc: "Steam Game Server" }
];

const acronyms = [
    { text: "CIA", mean: "Confidentiality, Integrity, Availability", desc: "The core triad of information security" },
    { text: "VPN", mean: "Virtual Private Network", desc: "Encrypted tunnel for secure remote access" },
    { text: "IoT", mean: "Internet of Things", desc: "Interconnected smart devices" },
    { text: "IP", mean: "Internet Protocol", desc: "Set of rules governing format of data sent via internet" },
    { text: "WWW", mean: "World Wide Web", desc: "Information system of documents" },
    { text: "URL", mean: "Uniform Resource Locator", desc: "Address of a given unique resource on the Web" },
    { text: "USB", mean: "Universal Serial Bus", desc: "Standard type of connection for many kinds of devices" },
    { text: "OS", mean: "Operating System", desc: "System software that manages computer hardware and software" },
    { text: "RAM", mean: "Random Access Memory", desc: "Computer's short-term memory" },
    { text: "ROM", mean: "Read-Only Memory", desc: "Non-volatile memory used in computers" },
    { text: "WiFi", mean: "Wireless Fidelity", desc: "Wireless networking technology" },
    { text: "LAN", mean: "Local Area Network", desc: "Network that connects computers within a limited area" },
    { text: "WAN", mean: "Wide Area Network", desc: "Telecommunications network that extends over a large geographical area" },
    { text: "SIEM", mean: "Security Information and Event Management", desc: "Real-time analysis of security alerts" },
    { text: "SOC", mean: "Security Operations Center", desc: "Facility giving centralized situational awareness" },
    { text: "APT", mean: "Advanced Persistent Threat", desc: "Prolonged and targeted cyberattack" },
    { text: "GDPR", mean: "General Data Protection Regulation", desc: "Data protection and privacy regulation in EU" },
    { text: "HIPAA", mean: "Health Insurance Portability and Accountability Act", desc: "US law for medical data privacy" },
    { text: "CVE", mean: "Common Vulnerabilities and Exposures", desc: "List of publicly disclosed cybersecurity vulnerabilities" },
    { text: "MAC", mean: "Media Access Control", desc: "Unique identifier assigned to a network interface controller" },
    { text: "NAT", mean: "Network Address Translation", desc: "Method of mapping an IP address space into another" },
    { text: "SaaS", mean: "Software as a Service", desc: "Software licensing and delivery model" },
    { text: "PaaS", mean: "Platform as a Service", desc: "Cloud computing services that provide a platform" },
    { text: "IaaS", mean: "Infrastructure as a Service", desc: "Online services that provide high-level APIs used to dereference various low-level details" },
    { text: "DDoS", mean: "Distributed Denial of Service", desc: "Malicious attempt to disrupt normal traffic" },
    { text: "XSS", mean: "Cross-Site Scripting", desc: "Injection of malicious scripts into web pages" },
    { text: "SQLi", mean: "SQL Injection", desc: "Code injection technique used to attack data-driven applications" },
    { text: "DNS", mean: "Domain Name System", desc: "Naming system for computers, services, or other resources" },
    { text: "DHCP", mean: "Dynamic Host Configuration Protocol", desc: "Network management protocol used on UDP/IP networks" },
    { text: "TCP", mean: "Transmission Control Protocol", desc: "One of the main protocols of the Internet protocol suite" },
    { text: "UDP", mean: "User Datagram Protocol", desc: "Communications protocol that is primarily used for establishing low-latency and loss-tolerating connections" },
    { text: "IDS", mean: "Intrusion Detection System", desc: "Device or software application that monitors a network or systems for malicious activity" },
    { text: "IPS", mean: "Intrusion Prevention System", desc: "Network security/threat prevention technology that examines network traffic flows" }
];

const commands = [
    { cmd: "ls", action: "List directory contents", os: "Linux" },
    { cmd: "cd", action: "Change current directory", os: "Linux" },
    { cmd: "grep", action: "Search text using patterns", os: "Linux" },
    { cmd: "chmod", action: "Change file modes/permissions", os: "Linux" },
    { cmd: "chown", action: "Change file owner and group", os: "Linux" },
    { cmd: "ssh", action: "Open SSH client", os: "Linux" },
    { cmd: "man", action: "Display manual pages", os: "Linux" },
    { cmd: "ps", action: "Report a snapshot of current processes", os: "Linux" },
    { cmd: "kill", action: "Terminate a process", os: "Linux" },
    { cmd: "top", action: "Display Linux processes", os: "Linux" },
    { cmd: "touch", action: "Change file timestamps / create empty file", os: "Linux" },
    { cmd: "mkdir", action: "Make directories", os: "Linux" },
    { cmd: "cp", action: "Copy files and directories", os: "Linux" },
    { cmd: "mv", action: "Move (rename) files", os: "Linux" },
    { cmd: "cat", action: "Concatenate and display files", os: "Linux" },
    { cmd: "pwd", action: "Print name of current/working directory", os: "Linux" },
    { cmd: "echo", action: "Display a line of text", os: "Linux" },
    { cmd: "head", action: "Output the first part of files", os: "Linux" },
    { cmd: "tail", action: "Output the last part of files", os: "Linux" },
    { cmd: "less", action: "Opposite of more", os: "Linux" },
    { cmd: "sudo", action: "Execute a command as another user", os: "Linux" },
    { cmd: "su", action: "Change user ID or become superuser", os: "Linux" },
    { cmd: "df", action: "Report file system disk space usage", os: "Linux" },
    { cmd: "du", action: "Estimate file space usage", os: "Linux" },
    { cmd: "find", action: "Search for files in a directory hierarchy", os: "Linux" },
    { cmd: "locate", action: "Find files by name", os: "Linux" },
    { cmd: "history", action: "Display command history", os: "Linux" },
    { cmd: "clear", action: "Clear the terminal screen", os: "Linux" },
    { cmd: "exit", action: "Cause normal process termination", os: "Linux" },
    { cmd: "nmap", action: "Network exploration tool and security / port scanner", os: "Linux" },
    { cmd: "tcpdump", action: "Dump traffic on a network", os: "Linux" },
    { cmd: "netstat", action: "Print network connections, routing tables, interface statistics", os: "Linux" },
    { cmd: "dd", action: "Convert and copy a file", os: "Linux" },
    { cmd: "tar", action: "An archiving utility", os: "Linux" },
    { cmd: "awk", action: "Pattern scanning and processing language", os: "Linux" },
    { cmd: "sed", action: "Stream editor for filtering and transforming text", os: "Linux" },
    { cmd: "ipconfig", action: "Display Windows IP configuration", os: "Windows" },
    { cmd: "tracert", action: "Trace route to a destination", os: "Windows" },
    { cmd: "cls", action: "Clear screen in Windows", os: "Windows" },
    { cmd: "dir", action: "List directory in Windows", os: "Windows" },
    { cmd: "tasklist", action: "Displays all running applications and services", os: "Windows" },
    { cmd: "taskkill", action: "Terminates tasks by process ID or image name", os: "Windows" },
    { cmd: "robocopy", action: "Robust File Copy", os: "Windows" },
    { cmd: "powershell", action: "Task automation and configuration management framework", os: "Windows" },
    { cmd: "shutdown", action: "Allows you to shut down or restart a local or remote computer", os: "Windows" },
    { cmd: "systeminfo", action: "Displays detailed configuration information about a computer and its operating system", os: "Windows" },
    { cmd: "gpupdate", action: "Updates Group Policy settings", os: "Windows" },
    { cmd: "format", action: "Formats a disk for use with Windows", os: "Windows" },
    { cmd: "diskpart", action: "Disk Partition utility", os: "Windows" }
];

const statusCodes = [
    { code: "200", meaning: "OK", type: "Success" },
    { code: "201", meaning: "Created", type: "Success" },
    { code: "202", meaning: "Accepted", type: "Success" },
    { code: "204", meaning: "No Content", type: "Success" },
    { code: "301", meaning: "Moved Permanently", type: "Redirection" },
    { code: "302", meaning: "Found (Temporary Redirect)", type: "Redirection" },
    { code: "304", meaning: "Not Modified", type: "Redirection" },
    { code: "400", meaning: "Bad Request", type: "Client Error" },
    { code: "401", meaning: "Unauthorized", type: "Client Error" },
    { code: "403", meaning: "Forbidden", type: "Client Error" },
    { code: "404", meaning: "Not Found", type: "Client Error" },
    { code: "405", meaning: "Method Not Allowed", type: "Client Error" },
    { code: "408", meaning: "Request Timeout", type: "Client Error" },
    { code: "418", meaning: "I'm a teapot", type: "Client Error" },
    { code: "429", meaning: "Too Many Requests", type: "Client Error" },
    { code: "500", meaning: "Internal Server Error", type: "Server Error" },
    { code: "501", meaning: "Not Implemented", type: "Server Error" },
    { code: "502", meaning: "Bad Gateway", type: "Server Error" },
    { code: "503", meaning: "Service Unavailable", type: "Server Error" },
    { code: "504", meaning: "Gateway Timeout", type: "Server Error" }
];

const extensions = [
    { ext: ".exe", type: "Executable", risk: "High" },
    { ext: ".bat", type: "Batch File", risk: "Medium" },
    { ext: ".ps1", type: "PowerShell Script", risk: "Medium" },
    { ext: ".js", type: "JavaScript File", risk: "Medium" },
    { ext: ".vbs", type: "VBScript File", risk: "Medium" },
    { ext: ".cmd", type: "Command Script", risk: "Medium" },
    { ext: ".msi", type: "Windows Installer", risk: "High" },
    { ext: ".jar", type: "Java Archive", risk: "Medium" },
    { ext: ".sh", type: "Shell Script", risk: "Medium" },
    { ext: ".py", type: "Python Script", risk: "Medium" },
    { ext: ".bin", type: "Binary File", risk: "Variable" },
    { ext: ".dll", type: "Dynamic Link Library", risk: "High" },
    { ext: ".iso", type: "Disc Image", risk: "Variable" },
    { ext: ".zip", type: "Compressed Archive", risk: "Low" },
    { ext: ".rar", type: "Compressed Archive", risk: "Low" },
    { ext: ".7z", type: "Compressed Archive", risk: "Low" },
    { ext: ".tar", type: "Tape Archive", risk: "Low" },
    { ext: ".gz", type: "Gzip Archive", risk: "Low" },
    { ext: ".txt", type: "Text File", risk: "None" },
    { ext: ".pdf", type: "Portable Document Format", risk: "Low" },
    { ext: ".docx", type: "Word Document", risk: "Low" },
    { ext: ".xlsx", type: "Excel Spreadsheet", risk: "Low" },
    { ext: ".pptx", type: "PowerPoint Presentation", risk: "Low" },
    { ext: ".jpg", type: "JPEG Image", risk: "None" },
    { ext: ".png", type: "PNG Image", risk: "None" },
    { ext: ".gif", type: "GIF Image", risk: "None" },
    { ext: ".mp4", type: "MPEG-4 Video", risk: "None" },
    { ext: ".mp3", type: "MP3 Audio", risk: "None" },
    { ext: ".html", type: "HyperText Markup Language", risk: "Low" },
    { ext: ".css", type: "Cascading Style Sheets", risk: "None" }
];

const attacks = [
    { name: "Phishing", desc: "Deceptive emails to steal data", type: "Social Engineering" },
    { name: "Vishing", desc: "Voice phishing attacks", type: "Social Engineering" },
    { name: "Smishing", desc: "SMS phishing attacks", type: "Social Engineering" },
    { name: "Spear Phishing", desc: "Targeted phishing attack", type: "Social Engineering" },
    { name: "Whaling", desc: "Phishing targeting executives", type: "Social Engineering" },
    { name: "DDoS", desc: "Flooding a network to cause outage", type: "Network Attack" },
    { name: "Man-in-the-Middle", desc: "Intercepting communication between two parties", type: "Network Attack" },
    { name: "SQL Injection", desc: "Malicious SQL statements inserted into entry fields", type: "Web Attack" },
    { name: "Cross-Site Scripting", desc: "Injecting malicious scripts into web pages", type: "Web Attack" },
    { name: "Brute Force", desc: "Trial and error method to guess passwords", type: "Password Attack" },
    { name: "Dictionary Attack", desc: "Using a list of common passwords to gain access", type: "Password Attack" },
    { name: "Rainbow Table", desc: "Using precomputed hash chains to crack passwords", type: "Password Attack" },
    { name: "Ransomware", desc: "Malware that encrypts files for payment", type: "Malware" },
    { name: "Trojan", desc: "Malware disguised as legitimate software", type: "Malware" },
    { name: "Worm", desc: "Self-replicating malware that spreads across networks", type: "Malware" },
    { name: "Spyware", desc: "Software that gathers information without user knowledge", type: "Malware" },
    { name: "Adware", desc: "Software automatically displaying advertisements", type: "Malware" },
    { name: "Rootkit", desc: "Malware designed to provide privileged access", type: "Malware" },
    { name: "Keylogger", desc: "Software recording keystrokes", type: "Malware" },
    { name: "Logic Bomb", desc: "Malicious code set to execute under specific conditions", type: "Malware" },
    { name: "Zero-Day", desc: "Exploiting a vulnerability before it is known/patched", type: "Exploit" },
    { name: "Buffer Overflow", desc: "Overwriting memory to corrupt data or crash system", type: "Exploit" },
    { name: "CSRF", desc: "Forcing a logged-on victim to submit a request", type: "Web Attack" },
    { name: "Session Hijacking", desc: "Taking over a user session", type: "Web Attack" }
];

const directories = [
    { path: "/bin", desc: "Essential command binaries", os: "Linux" },
    { path: "/boot", desc: "Static files of the boot loader", os: "Linux" },
    { path: "/dev", desc: "Device files", os: "Linux" },
    { path: "/etc", desc: "Host-specific system configuration", os: "Linux" },
    { path: "/lib", desc: "Essential shared libraries and kernel modules", os: "Linux" },
    { path: "/media", desc: "Mount point for removable media", os: "Linux" },
    { path: "/mnt", desc: "Mount point for mounting a filesystem temporarily", os: "Linux" },
    { path: "/opt", desc: "Add-on application software packages", os: "Linux" },
    { path: "/proc", desc: "Virtual filesystem providing process and kernel information", os: "Linux" },
    { path: "/root", desc: "Home directory for the root user", os: "Linux" },
    { path: "/run", desc: "Data relevant to running processes", os: "Linux" },
    { path: "/sbin", desc: "Essential system binaries", os: "Linux" },
    { path: "/srv", desc: "Data for services provided by this system", os: "Linux" },
    { path: "/sys", desc: "Virtual filesystem providing information about kernel devices", os: "Linux" },
    { path: "/tmp", desc: "Temporary files", os: "Linux" },
    { path: "/usr", desc: "Secondary hierarchy for read-only user data", os: "Linux" },
    { path: "/var", desc: "Variable files (logs, spool files, temporary files)", os: "Linux" },
    { path: "/home", desc: "User home directories", os: "Linux" }
];

// --- Helper Functions ---

function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function generateOptions(correct, allItems, key) {
    // Get distinct incorrect options
    let pool = allItems.filter(i => i[key] !== correct);
    pool = shuffle(pool).slice(0, 3).map(i => i[key]);
    
    const options = [correct, ...pool];
    return {
        options: shuffle(options),
        correctIndex: -1 // Will calculate after shuffle
    };
}

// Helper to chunk questions by difficulty
function chunkAndCreateQuizzes(allQuestions, baseTitle, baseTag) {
    const tiered = { easy: [], medium: [], hard: [] };
    
    allQuestions.forEach(q => {
        if (tiered[q.difficulty]) tiered[q.difficulty].push(q);
        else tiered['medium'].push(q);
    });

    const quizzes = [];
    
    // Create quizzes for each tier
    Object.keys(tiered).forEach(tier => {
        const tierQuestions = tiered[tier];
        if (tierQuestions.length === 0) return;

        // Chunk into groups of 10
        for (let i = 0; i < tierQuestions.length; i += 10) {
            const chunk = tierQuestions.slice(i, i + 10);
            const part = Math.floor(i/10) + 1;
            
            // Map difficulty to display name
            const tierName = tier.charAt(0).toUpperCase() + tier.slice(1); // Easy, Medium, Hard
            let titleSuffix = `(${tierName})`; 
            if (chunk.length > 10) titleSuffix += ` ${part}`; // Only number if multiple chunks in same tier

            quizzes.push({
                title: `${baseTitle} ${titleSuffix}`,
                description: `${tierName} level questions about ${baseTitle}.`,
                difficulty: tier,
                estimatedTime: 5,
                category: "General",
                tags: [baseTag, tier],
                questions: chunk
            });
        }
    });

    return quizzes;
}

// --- Generators (Tiered) ---

const generatePortQuizzes = () => {
    const questions = ports.map(p => {
        const portNum = parseInt(p.port);
        let diff = 'medium';
        if (['20','21','22','23','25','53','80','110','143','443'].includes(p.port)) diff = 'easy';
        else if (portNum > 1023) diff = 'hard';

        const { options } = generateOptions(p.port, ports, 'port');
        return {
            questionText: `What is the default port for ${p.service}?`,
            options: options,
            correctAnswer: options.indexOf(p.port),
            explanation: `${p.service} typically operates on port ${p.port}. ${p.desc}`,
            difficulty: diff,
            category: "Network Ports"
        };
    });

    return chunkAndCreateQuizzes(questions, "Port Mastery", "network");
};

const generateAcronymQuizzes = () => {
    const easyTerms = ['CIA', 'VPN', 'IoT', 'IP', 'WWW', 'URL', 'USB', 'OS', 'RAM', 'ROM', 'WiFi', 'LAN', 'WAN'];
    const hardTerms = ['SIEM', 'SOC', 'APT', 'GDPR', 'HIPAA', 'CVE', 'MAC', 'NAT', 'SaaS', 'PaaS', 'IaaS'];

    const questions = acronyms.map(a => {
        let diff = 'medium';
        if (easyTerms.includes(a.text)) diff = 'easy';
        else if (hardTerms.includes(a.text)) diff = 'hard';

        const { options } = generateOptions(a.mean, acronyms, 'mean');
        return {
            questionText: `What does "${a.text}" stand for?`,
            options: options,
            correctAnswer: options.indexOf(a.mean),
            explanation: `${a.text}: ${a.mean}. ${a.desc}`,
            difficulty: diff,
            category: "Terminology"
        };
    });

    return chunkAndCreateQuizzes(questions, "Cyber Lingo", "acronyms");
};

const generateCommandQuizzes = () => {
    const easyCmds = ['ls', 'cd', 'cp', 'mv', 'rm', 'mkdir', 'pwd', 'clear', 'exit', 'echo', 'cat'];
    const hardCmds = ['chmod', 'chown', 'netstat', 'nmap', 'tcpdump', 'dd', 'tar', 'grep', 'awk', 'sed'];

    const questions = commands.map(c => {
        let diff = 'medium';
        if (easyCmds.includes(c.cmd)) diff = 'easy';
        else if (hardCmds.includes(c.cmd)) diff = 'hard';

        const { options } = generateOptions(c.action, commands, 'action');
         return {
            questionText: `Which command is used to: "${c.action}"?`,
            options: options,
            correctAnswer: options.indexOf(c.action),
            explanation: `The '${c.cmd}' command is used to ${c.action}.`,
            difficulty: diff,
            category: "Command Line"
        };
    });
    return chunkAndCreateQuizzes(questions, "Terminal Warrior", "linux");
};

const generateStatusQuizzes = () => {
    const questions = statusCodes.map(s => {
        let diff = 'medium';
        if (['200','404','500','403','401'].includes(s.code)) diff = 'easy';
        else if (s.code.startsWith('5')) diff = 'hard';

         const { options } = generateOptions(s.meaning, statusCodes, 'meaning');
         return {
            questionText: `HTTP ${s.code} indicates:`,
            options: options,
            correctAnswer: options.indexOf(s.meaning),
            explanation: `${s.code} is a ${s.type} code for "${s.meaning}".`,
            difficulty: diff,
            category: "Web Security"
        };
    });
    return chunkAndCreateQuizzes(questions, "Status Codes", "web");
}

const generateExtensionQuizzes = () => {
    const questions = extensions.map(e => {
         const { options } = generateOptions(e.type, extensions, 'type');
         return {
            questionText: `What type of file is "${e.ext}"?`,
            options: options,
            correctAnswer: options.indexOf(e.type),
            explanation: `The extension ${e.ext} is associated with ${e.type} files. Risk Level: ${e.risk}.`,
            difficulty: 'easy', 
            category: "File Security"
        };
    });
    return chunkAndCreateQuizzes(questions, "Extension Recon", "files");
}

const generateAttackQuizzes = () => {
    const easyAttacks = ['Phishing', 'Virus', 'Trojan', 'Ransomware', 'Spyware'];
    const hardAttacks = ['Zero-Day', 'Rootkit', 'Buffer Overflow', 'CSRF', 'Man-in-the-Middle', 'APT'];

    const questions = attacks.map(a => {
        let diff = 'medium';
        if (easyAttacks.includes(a.name)) diff = 'easy';
        else if (hardAttacks.includes(a.name)) diff = 'hard';

         const { options } = generateOptions(a.desc, attacks, 'desc');
         return {
            questionText: `Explain a "${a.name}" attack:`,
            options: options,
            correctAnswer: options.indexOf(a.desc),
            explanation: `${a.name} is a type of ${a.type}: ${a.desc}.`,
            difficulty: diff,
            category: "Threats"
        };
    });
    return chunkAndCreateQuizzes(questions, "Threat Hunter", "attacks");
}

const generateDirectoryQuizzes = () => {
    const questions = directories.map(d => {
         const { options } = generateOptions(d.desc, directories, 'desc');
         return {
            questionText: `What is the purpose of the "${d.path}" directory in Linux?`,
            options: options,
            correctAnswer: options.indexOf(d.desc),
            explanation: `${d.path} contains ${d.desc}.`,
            difficulty: 'medium', 
            category: "Linux Fundamentals"
        };
    });
    return chunkAndCreateQuizzes(questions, "File System", "linux");
}

// --- Main Execution ---

const allQuizzes = [
    ...generatePortQuizzes(),
    ...generateAcronymQuizzes(),
    ...generateCommandQuizzes(),
    ...generateStatusQuizzes(),
    ...generateExtensionQuizzes(),
    ...generateAttackQuizzes(),
    ...generateDirectoryQuizzes()
];

const outputPath = path.join(__dirname, 'bulk_quizzes.json');
fs.writeFileSync(outputPath, JSON.stringify(allQuizzes, null, 2));

console.log(`✅ Generated ${allQuizzes.length} Quizzes with approx ${allQuizzes.length * 10} questions.`);
console.log(`Saved to ${outputPath}`);
