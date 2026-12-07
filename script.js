'use strict';

document.addEventListener('DOMContentLoaded', () => {

    // YOUR CLOUDFLARE WORKER URL & UPDATED MODEL
    const CONFIG = {
        GROQ_PROXY_URL: "https://i-job.ibrahimahmadrufai309.workers.dev", 
        MODEL: "openai/gpt-oss-120b", 
        // UPDATED SYSTEM PROMPT: Friendly, expert mentor, less strict, relates everything back to careers
        SYSTEM_PROMPT: "You are the official iJobs AI Career Assistant. Your primary focus is helping users navigate the iJobs platform (remote jobs, CVs, onboarding). However, you are also a friendly, expert career mentor. If a user asks a general question (e.g., about tech trends, interview nerves, or general life advice), do NOT refuse to answer. Instead, answer helpfully and thoughtfully, but always smoothly relate your answer back to career growth, professional development, or landing a job on iJobs. Be conversational, encouraging, and practical. FORMATTING RULE: You must use **bold** for important keywords, *italics* for emphasis, and bullet points (- ) for lists so your responses are highly readable and stylish."
    };

    const Utils = {
        showToast: (message) => {
            const toast = document.getElementById('toast');
            const toastMsg = document.getElementById('toast-msg');
            if (!toast) return;
            toastMsg.textContent = message;
            toast.classList.add('show');
            setTimeout(() => toast.classList.remove('show'), 3000);
        },
        getSavedJobs: () => JSON.parse(localStorage.getItem('ijobs_saved')) || [],
        saveJobs: (jobs) => localStorage.setItem('ijobs_saved', JSON.stringify(jobs)),
        
        // Smart Markdown Parser for Bold, Italics, and Lists
        parseMarkdown: (text) => {
            let html = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
            
            const lines = html.split('\n');
            let inList = false;
            let output = [];
            
            lines.forEach(line => {
                const listMatch = line.match(/^[\-\*]\s+(.*)/);
                if (listMatch) {
                    if (!inList) { output.push('<ul>'); inList = true; }
                    output.push(`<li>${listMatch[1]}</li>`);
                } else {
                    if (inList) { output.push('</ul>'); inList = false; }
                    output.push(line);
                }
            });
            if (inList) output.push('</ul>');
            
            return output.join('<br>').replace(/<\/ul><br>/g, '</ul>').replace(/<br><ul>/g, '<ul>');
        }
    };

    const WordRotator = {
        init: () => {
            const words = document.querySelectorAll('.rotating-word');
            if (words.length === 0) return;
            let currentIndex = 0;
            setInterval(() => {
                const currentWord = words[currentIndex];
                currentWord.classList.remove('active');
                currentWord.classList.add('exit-up');
                currentIndex = (currentIndex + 1) % words.length;
                const nextWord = words[currentIndex];
                nextWord.classList.remove('exit-up');
                nextWord.classList.add('enter-down');
                void nextWord.offsetWidth; 
                nextWord.classList.remove('enter-down');
                nextWord.classList.add('active');
                setTimeout(() => currentWord.classList.remove('exit-up'), 500);
            }, 2500);
        }
    };

    const ScrollEffects = {
        init: () => {
            const backToTopBtn = document.getElementById('back-to-top');
            window.addEventListener('scroll', () => {
                if (window.scrollY > 500) backToTopBtn.classList.add('show');
                else backToTopBtn.classList.remove('show');
            }, { passive: true });
            backToTopBtn?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
        }
    };

    const UI = {
        init: () => {
            const menuBtn = document.getElementById('menu-btn');
            const closeMenuBtn = document.getElementById('close-menu-btn');
            const mobileMenu = document.getElementById('mobile-menu');
            const mobileMenuOverlay = document.getElementById('mobile-menu-overlay');
            const modals = document.querySelectorAll('.modal-overlay');
            const closeBtns = document.querySelectorAll('.close-modal');

            const toggleMenu = () => {
                mobileMenu.classList.toggle('active');
                mobileMenuOverlay.classList.toggle('active');
            };
            
            if(menuBtn) menuBtn.addEventListener('click', toggleMenu);
            if(closeMenuBtn) closeMenuBtn.addEventListener('click', toggleMenu);
            if(mobileMenuOverlay) mobileMenuOverlay.addEventListener('click', toggleMenu);
            const closeAllModals = () => modals.forEach(m => m.classList.remove('active'));

            const scrollToJobs = (e) => {
                if(e) e.preventDefault();
                if(mobileMenu.classList.contains('active')) toggleMenu(); 
                document.getElementById('job-feed-section').scrollIntoView({ behavior: 'smooth' });
            };
            document.getElementById('nav-find-jobs')?.addEventListener('click', scrollToJobs);
            document.getElementById('mobile-find-jobs')?.addEventListener('click', scrollToJobs);

            document.getElementById('nav-post-job')?.addEventListener('click', () => document.getElementById('post-job-modal').classList.add('active'));
            document.getElementById('mobile-post-job')?.addEventListener('click', () => { toggleMenu(); document.getElementById('post-job-modal').classList.add('active'); });
            
            document.getElementById('nav-profile')?.addEventListener('click', () => { Jobs.renderSavedJobs(); document.getElementById('profile-modal').classList.add('active'); });
            document.getElementById('mobile-profile')?.addEventListener('click', () => { toggleMenu(); Jobs.renderSavedJobs(); document.getElementById('profile-modal').classList.add('active'); });
            
            document.getElementById('btn-onboard')?.addEventListener('click', () => document.getElementById('onboard-modal').classList.add('active'));
            document.getElementById('mobile-onboard')?.addEventListener('click', () => { toggleMenu(); document.getElementById('onboard-modal').classList.add('active'); });

            closeBtns.forEach(btn => btn.addEventListener('click', closeAllModals));
            modals.forEach(modal => modal.addEventListener('click', (e) => { if (e.target === modal) closeAllModals(); }));

            document.getElementById('onboard-form')?.addEventListener('submit', (e) => { e.preventDefault(); closeAllModals(); Utils.showToast("Onboarding completed!"); });
            document.getElementById('apply-form')?.addEventListener('submit', (e) => { e.preventDefault(); closeAllModals(); Utils.showToast("Application submitted!"); });

            const searchInput = document.getElementById('main-search');
            const searchBtn = document.getElementById('search-btn');
            const noResults = document.getElementById('no-results');
            const jobFeedContainer = document.getElementById('job-feed-container');

            const performSearch = () => {
                const term = searchInput.value.toLowerCase().trim();
                const cards = jobFeedContainer.querySelectorAll('.job-card');
                let hasResults = false;
                cards.forEach(card => {
                    if (card.textContent.toLowerCase().includes(term)) { card.classList.remove('hidden'); hasResults = true; }
                    else card.classList.add('hidden');
                });
                if(noResults) noResults.classList.toggle('hidden', hasResults);
            };
            searchInput?.addEventListener('input', performSearch);
            searchBtn?.addEventListener('click', performSearch);
            searchInput?.addEventListener('keypress', (e) => { if (e.key === 'Enter') performSearch(); });

            const postLocationType = document.getElementById('post-location-type');
            const specificLocationGroup = document.getElementById('specific-location-group');
            const postCountrySelect = document.getElementById('post-country');

            if(postLocationType) {
                postLocationType.addEventListener('change', (e) => {
                    if (e.target.value === 'Remote') {
                        specificLocationGroup.classList.add('hidden');
                        postCountrySelect.required = false;
                        postCountrySelect.value = ''; 
                    } else {
                        specificLocationGroup.classList.remove('hidden');
                        postCountrySelect.required = true;
                    }
                });
            }
        }
    };

    const Jobs = {
        extraJobs: [
            { title: "Frontend Developer (React)", company: "TechFlow", location: "Remote in UK", type: "Full time", pay: "$4,000/mo", color: "#3B82F6", initial: "T" },
            { title: "Product Designer", company: "Creative Labs", location: "Remote in EU", type: "Contract", pay: "Pay not stated", color: "#8B5CF6", initial: "C" },
            { title: "Backend Engineer (Node.js)", company: "ServerStack", location: "Remote in US", type: "Full time", pay: "$6,500/mo", color: "#EF4444", initial: "S" },
            { title: "Social Media Manager", company: "Growth Hackers", location: "Remote in CA", type: "Part time", pay: "$1,500/mo", color: "#F59E0B", initial: "G" },
            { title: "QA Tester", company: "PlayTest", location: "Remote in AU", type: "Contract", pay: "$25/hr", color: "#10B981", initial: "P" },
            { title: "DevOps Engineer", company: "CloudNine", location: "Remote in IN", type: "Full time", pay: "Pay not stated", color: "#6366F1", initial: "C" },
            { title: "Content Writer", company: "WordSmiths", location: "Remote in ZA", type: "Part time", pay: "$800/mo", color: "#EC4899", initial: "W" }
        ],
        init: () => { Jobs.injectExtraJobs(); Jobs.bindEvents(); Jobs.updateAllSaveIcons(); },
        createJobHTML: (job) => {
            const savedJobs = Utils.getSavedJobs();
            const isSaved = savedJobs.some(j => j.title === job.title && j.company === job.company);
            
            return `
                <div class="job-card">
                    <div class="card-header">
                        <div class="company-info">
                            <div class="company-logo" style="background:${job.color};">${job.initial}</div>
                            <div class="job-details-col">
                                <h3 class="job-title">${job.title}</h3>
                                <p class="company-name">${job.company} • ${job.location}</p>
                                <span class="pay-inline">${job.pay}</span>
                            </div>
                        </div>
                        <button class="save-job-btn ${isSaved ? 'saved' : ''}" data-title="${job.title}" data-company="${job.company}" data-location="${job.location}">
                            <i class="${isSaved ? 'fa-solid' : 'fa-regular'} fa-bookmark"></i>
                        </button>
                    </div>
                    <div class="card-tags">
                        <span class="tag"><i class="fa-solid fa-clock"></i> ${job.type}</span>
                        <span class="tag"><i class="fa-solid fa-location-dot"></i> ${job.location}</span>
                    </div>
                    <div class="card-footer-actions"><button class="apply-btn" data-job="${job.title}">Apply Now</button></div>
                </div>
            `;
        },
        injectExtraJobs: () => {
            const container = document.getElementById('job-feed-container');
            if(container) Jobs.extraJobs.forEach(job => container.insertAdjacentHTML('beforeend', Jobs.createJobHTML(job)));
        },
        bindEvents: () => {
            const container = document.getElementById('job-feed-container');
            if(!container) return;

            container.addEventListener('click', (e) => {
                const saveBtn = e.target.closest('.save-job-btn');
                if (saveBtn) {
                    const title = saveBtn.getAttribute('data-title');
                    const company = saveBtn.getAttribute('data-company');
                    let savedJobs = Utils.getSavedJobs();
                    const exists = savedJobs.find(j => j.title === title && j.company === company);
                    if (exists) {
                        savedJobs = savedJobs.filter(j => !(j.title === title && j.company === company));
                        saveBtn.classList.remove('saved'); saveBtn.querySelector('i').className = 'fa-regular fa-bookmark';
                        Utils.showToast("Job removed.");
                    } else {
                        savedJobs.push({ title, company, location: saveBtn.getAttribute('data-location') });
                        saveBtn.classList.add('saved'); saveBtn.querySelector('i').className = 'fa-solid fa-bookmark';
                        Utils.showToast("Job saved!");
                    }
                    Utils.saveJobs(savedJobs);
                }
                const applyBtn = e.target.closest('.apply-btn');
                if (applyBtn) {
                    document.getElementById('apply-job-title').textContent = applyBtn.getAttribute('data-job');
                    document.getElementById('apply-modal').classList.add('active');
                }
            });

            document.getElementById('post-job-form')?.addEventListener('submit', (e) => {
                e.preventDefault();
                const company = document.getElementById('post-company').value;
                const title = document.getElementById('post-title').value;
                const type = document.getElementById('post-type').value;
                const locType = document.getElementById('post-location-type').value;
                const specificLoc = document.getElementById('post-country').value; 
                const salaryInput = document.getElementById('post-salary').value.trim();
                
                let finalLocation = locType !== 'Remote' && specificLoc ? `${locType} (${specificLoc})` : locType;
                const salary = salaryInput || 'Pay not stated';
                
                const newJob = { title, company, location: finalLocation, type, pay: salary, color: "#4F46E5", initial: company.charAt(0).toUpperCase() };
                container.insertAdjacentHTML('afterbegin', Jobs.createJobHTML(newJob));
                
                document.getElementById('post-job-form').reset();
                document.getElementById('specific-location-group').classList.add('hidden');
                document.getElementById('post-country').required = false;
                document.getElementById('post-job-modal').classList.remove('active');
                Utils.showToast("Job published!");
            });

            const aiGenerateBtn = document.getElementById('ai-generate-desc');
            if (aiGenerateBtn) {
                aiGenerateBtn.addEventListener('click', () => {
                    const title = document.getElementById('post-title').value.trim() || "Frontend Developer";
                    const mockJobDescription = `About the Role:\nWe are looking for a talented ${title} to join our team.\n\nRequirements:\n- 3+ years experience.\n- Strong communication.`;
                    const postJobDesc = document.getElementById('post-desc');
                    aiGenerateBtn.disabled = true; aiGenerateBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating...';
                    postJobDesc.value = '';
                    let i = 0;
                    const typingInterval = setInterval(() => {
                        postJobDesc.value += mockJobDescription.charAt(i); i++;
                        if (i >= mockJobDescription.length) { clearInterval(typingInterval); aiGenerateBtn.disabled = false; aiGenerateBtn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Generate with AI'; }
                    }, 10);
                });
            }
        },
        updateAllSaveIcons: () => {
            const savedJobs = Utils.getSavedJobs();
            document.querySelectorAll('.save-job-btn').forEach(btn => {
                if (savedJobs.some(j => j.title === btn.getAttribute('data-title') && j.company === btn.getAttribute('data-company'))) {
                    btn.classList.add('saved'); btn.querySelector('i').className = 'fa-solid fa-bookmark';
                }
            });
        },
        renderSavedJobs: () => {
            const list = document.getElementById('saved-jobs-list');
            if(!list) return;
            const savedJobs = Utils.getSavedJobs();
            if (savedJobs.length === 0) { list.innerHTML = `<div class="empty-state"><i class="fa-regular fa-bookmark"></i><p>No saved jobs yet.</p></div>`; return; }
            list.innerHTML = savedJobs.map((job, index) => `
                <div class="saved-job-item">
                    <div class="saved-job-info"><h4>${job.title}</h4><p>${job.company} • ${job.location}</p></div>
                    <button class="remove-saved-btn" onclick="window.removeSavedJob(${index})"><i class="fa-solid fa-trash"></i></button>
                </div>
            `).join('');
        }
    };

    window.removeSavedJob = (index) => {
        let savedJobs = Utils.getSavedJobs(); savedJobs.splice(index, 1); Utils.saveJobs(savedJobs);
        Jobs.renderSavedJobs(); Jobs.updateAllSaveIcons(); Utils.showToast("Job removed.");
    };

    const Chat = {
        init: () => {
            const chatToggle = document.getElementById('ai-chat-toggle');
            const chatWindow = document.getElementById('ai-chat-window');
            const closeChatBtn = document.getElementById('close-chat');
            const chatInput = document.getElementById('chat-input');
            const sendBtn = document.getElementById('send-btn');
            const chatMessages = document.getElementById('chat-messages');
            const typingIndicator = document.getElementById('typing-indicator');
            const micBtn = document.getElementById('mic-btn');

            if(!chatWindow) return;

            const visualizerContainer = document.createElement('div');
            visualizerContainer.id = 'voice-visualizer';
            visualizerContainer.style.cssText = `display: none; position: absolute; bottom: 70px; left: 50%; transform: translateX(-50%); background: rgba(31, 41, 55, 0.9); padding: 10px 16px; border-radius: 30px; gap: 4px; align-items: flex-end; height: 40px; z-index: 1001; box-shadow: 0 4px 15px rgba(0,0,0,0.2); backdrop-filter: blur(5px);`;
            for(let i=0; i<8; i++) {
                const bar = document.createElement('div');
                bar.className = 'voice-bar';
                bar.style.cssText = `width: 4px; background: #10B981; border-radius: 3px; height: 8px; transition: height 0.1s ease;`;
                visualizerContainer.appendChild(bar);
            }
            chatWindow.appendChild(visualizerContainer);

            const closeChat = () => { chatWindow.classList.add('hidden'); chatToggle.innerHTML = '<i class="fa-solid fa-comment-dots"></i><span class="pulse-ring"></span>'; };
            chatToggle?.addEventListener('click', () => {
                if (chatWindow.classList.contains('hidden')) { chatWindow.classList.remove('hidden'); chatToggle.innerHTML = '<i class="fa-solid fa-xmark"></i>'; setTimeout(() => chatInput.focus(), 300); }
                else closeChat();
            });
            closeChatBtn?.addEventListener('click', closeChat);
            const scrollToBottom = () => chatMessages.scrollTop = chatMessages.scrollHeight;

            const appendMessage = (text, sender) => {
                const msgDiv = document.createElement('div');
                msgDiv.classList.add('message', sender === 'user' ? 'user-msg' : 'ai-msg');
                const contentDiv = document.createElement('div'); contentDiv.classList.add('msg-content');
                
                if (sender === 'user') {
                    contentDiv.innerHTML = text.replace(/\n/g, '<br>');
                } else {
                    contentDiv.innerHTML = Utils.parseMarkdown(text);
                }
                
                msgDiv.appendChild(contentDiv);
                chatMessages.insertBefore(msgDiv, typingIndicator); scrollToBottom();
            };

            const handleSend = async () => {
                const text = chatInput.value.trim();
                if (!text) return;
                
                appendMessage(text, 'user'); 
                chatInput.value = '';
                
                // HIDE THE KEYBOARD IMMEDIATELY AFTER SENDING
                chatInput.blur();

                chatInput.disabled = true; 
                sendBtn.disabled = true; 
                typingIndicator.classList.remove('hidden'); 
                scrollToBottom();

                try {
                    const response = await fetch(CONFIG.GROQ_PROXY_URL, {
                        method: 'POST', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            model: CONFIG.MODEL,
                            messages: [{ role: "system", content: CONFIG.SYSTEM_PROMPT }, { role: "user", content: text }],
                            temperature: 0.7, // Increased temperature slightly for more natural, less robotic responses
                            max_tokens: 400
                        })
                    });
                    
                    if (!response.ok) throw new Error("Connection error");
                    
                    const data = await response.json();
                    typingIndicator.classList.add('hidden'); 
                    appendMessage(data.choices[0].message.content, 'ai');
                } catch (error) {
                    console.error(error);
                    typingIndicator.classList.add('hidden'); 
                    appendMessage("I'm having trouble connecting right now. Please try again.", 'ai');
                } finally { 
                    chatInput.disabled = false; 
                    sendBtn.disabled = false; 
                }
            };

            sendBtn?.addEventListener('click', handleSend);
            chatInput?.addEventListener('keypress', (e) => { if (e.key === 'Enter') handleSend(); });

            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            let audioContext, analyser, dataArray, source, stream, animationId;

            if (SpeechRecognition && micBtn) {
                const recognition = new SpeechRecognition();
                recognition.continuous = true; recognition.interimResults = true; recognition.lang = 'en-US';

                const startVisualizer = async () => {
                    try {
                        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                        audioContext = new (window.AudioContext || window.webkitAudioContext)();
                        analyser = audioContext.createAnalyser(); source = audioContext.createMediaStreamSource(stream);
                        source.connect(analyser); analyser.fftSize = 32; dataArray = new Uint8Array(analyser.frequencyBinCount);
                        visualizerContainer.style.display = 'flex';
                        const draw = () => {
                            animationId = requestAnimationFrame(draw); analyser.getByteFrequencyData(dataArray);
                            const bars = visualizerContainer.querySelectorAll('.voice-bar');
                            bars.forEach((bar, index) => { const value = dataArray[index] || 0; bar.style.height = `${Math.max(8, (value / 255) * 32)}px`; });
                        };
                        draw();
                    } catch (err) {}
                };
                const stopVisualizer = () => {
                    visualizerContainer.style.display = 'none'; if(animationId) cancelAnimationFrame(animationId);
                    if(stream) stream.getTracks().forEach(track => track.stop());
                    if(audioContext && audioContext.state !== 'closed') audioContext.close();
                };

                micBtn.addEventListener('click', () => {
                    if (micBtn.classList.contains('recording')) recognition.stop();
                    else { try { recognition.start(); } catch(e) {} }
                });
                recognition.onstart = () => { micBtn.classList.add('recording'); chatInput.placeholder = "Listening..."; startVisualizer(); };
                recognition.onresult = (event) => {
                    let interim = '', final = '';
                    for (let i = event.resultIndex; i < event.results.length; ++i) {
                        if (event.results[i].isFinal) final += event.results[i][0].transcript;
                        else interim += event.results[i][0].transcript;
                    }
                    chatInput.value = final || interim;
                };
                recognition.onerror = () => { stopVisualizer(); micBtn.classList.remove('recording'); chatInput.placeholder = "Ask about iJobs..."; };
                recognition.onend = () => { stopVisualizer(); micBtn.classList.remove('recording'); chatInput.placeholder = "Ask about iJobs..."; };
            } else if (micBtn) { 
                micBtn.style.display = 'none'; 
            }
        }
    };

    WordRotator.init(); ScrollEffects.init(); UI.init(); Jobs.init(); Chat.init();

    document.querySelectorAll('.suggestion-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const searchInput = document.getElementById('main-search');
            if (searchInput) {
                searchInput.value = chip.textContent; searchInput.focus();
                searchInput.dispatchEvent(new Event('input')); 
                searchInput.style.background = 'var(--primary-light)';
                setTimeout(() => searchInput.style.background = 'transparent', 400);
            }
        });
    });
});