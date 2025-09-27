document.addEventListener('DOMContentLoaded', () => {
    // Variables globales pour stocker les données
    let partnersData = [];
    let roomCategories = [];
    let commissionRates = {};
    let discountSettings = {};

    // Éléments DOM
    const csvFileInput = document.getElementById('csv-file');
    const csvDropArea = document.getElementById('csv-drop-area');
    const fileInfo = document.getElementById('file-info');
    const fileName = document.getElementById('file-name');
    const partnersCount = document.getElementById('partners-count');
    const nextToStep2Btn = document.getElementById('next-to-step2');

    const stepContents = {
        1: document.getElementById('step1-content'),
        2: document.getElementById('step2-content'),
        3: document.getElementById('step3-content'),
        4: document.getElementById('step4-content')
    };

    const commissionTableBody = document.getElementById('commission-table-body');
    const prevToStep1Btn = document.getElementById('prev-to-step1');
    const nextToStep3Btn = document.getElementById('next-to-step3');
    const newRoomInput = document.getElementById('new-room');
    const addRoomBtn = document.getElementById('add-room');
    const roomList = document.getElementById('room-list');
    const prevToStep2Btn = document.getElementById('prev-to-step2');
    const nextToStep4Btn = document.getElementById('next-to-step4');
    const jsonPreview = document.getElementById('json-preview');
    const prevToStep3Btn = document.getElementById('prev-to-step3');
    const downloadJsonBtn = document.getElementById('download-json');
    const progressBar = document.getElementById('progress');
    const stepIndicators = document.querySelectorAll('.step');

    // --- Gestion de la navigation et des étapes ---

    const navigateToStep = (stepNumber) => {
        Object.values(stepContents).forEach(content => content.classList.add('hidden'));
        stepContents[stepNumber].classList.remove('hidden');
        updateStepIndicator(stepNumber);
    };

    const updateStepIndicator = (stepNumber) => {
        stepIndicators.forEach((step, index) => {
            step.classList.remove('active', 'completed');
            if (index + 1 < stepNumber) {
                step.classList.add('completed');
            } else if (index + 1 === stepNumber) {
                step.classList.add('active');
            }
        });
        progressBar.style.width = ((stepNumber - 1) / 3 * 100) + '%';
    };
    
    nextToStep2Btn.addEventListener('click', () => {
        navigateToStep(2);
        populateCommissionTable();
    });
    prevToStep1Btn.addEventListener('click', () => navigateToStep(1));
    nextToStep3Btn.addEventListener('click', () => navigateToStep(3));
    prevToStep2Btn.addEventListener('click', () => navigateToStep(2));
    nextToStep4Btn.addEventListener('click', () => {
        navigateToStep(4);
        generateJsonPreview();
    });
    prevToStep3Btn.addEventListener('click', () => navigateToStep(3));


    // --- Étape 1: Importation CSV ---

    const setupCsvImport = () => {
        csvDropArea.addEventListener('click', () => csvFileInput.click());
        
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            csvDropArea.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
            });
        });

        csvDropArea.addEventListener('dragover', () => {
            csvDropArea.classList.add('dragover');
        });

        csvDropArea.addEventListener('dragleave', () => {
            csvDropArea.classList.remove('dragover');
        });

        csvDropArea.addEventListener('drop', (e) => {
            csvDropArea.classList.remove('dragover');
            if (e.dataTransfer.files.length) {
                csvFileInput.files = e.dataTransfer.files;
                handleCsvFile(e.dataTransfer.files[0]);
            }
        });

        csvFileInput.addEventListener('change', (e) => {
            if (e.target.files.length) {
                handleCsvFile(e.target.files[0]);
            }
        });
    };

    const handleCsvFile = (file) => {
        if (!file || !file.name.toLowerCase().endsWith('.csv')) {
            alert('Veuillez sélectionner un fichier CSV valide.');
            return;
        }

        fileName.textContent = file.name;
        const reader = new FileReader();
        reader.onload = (e) => parseCsvData(e.target.result);
        reader.onerror = () => alert('Erreur lors de la lecture du fichier.');
        reader.readAsText(file, 'UTF-8');
    };

    const parseCsvData = (csvContent) => {
        try {
            const lines = csvContent.split('\n').map(line => line.trim()).filter(line => line);
            partnersData = [];
            let currentPartner = null;

            // Commencer à la deuxième ligne pour ignorer l'en-tête
            lines.slice(1).forEach(line => {
                const parts = line.split(';');
                
                // Si la première colonne n'est pas vide, c'est un nouveau partenaire
                if (parts[0] && parts[0].trim() !== '') {
                    currentPartner = {
                        name: parts[0].trim(),
                        plans: []
                    };
                    partnersData.push(currentPartner);
                }
                
                // Si un partenaire est défini et que la deuxième colonne contient un plan tarifaire
                if (currentPartner && parts[1] && parts[1].trim() !== '') {
                    currentPartner.plans.push(parts[1].trim());
                }
            });

            if (partnersData.length === 0) {
                alert("Le fichier CSV semble vide ou mal formaté. Assurez-vous d'utiliser un point-virgule (;) comme séparateur.");
                return;
            }

            partnersCount.textContent = partnersData.length;
            fileInfo.classList.remove('hidden');
            nextToStep2Btn.disabled = false;

            // Initialiser ou réinitialiser les configurations
            commissionRates = {};
            discountSettings = {};
            partnersData.forEach(partner => {
                commissionRates[partner.name] = 0;
                discountSettings[partner.name] = {
                    enabled: false,
                    percentage: 0,
                    excludePlansContaining: []
                };
            });
        } catch (error) {
            alert("Une erreur est survenue lors du traitement du CSV. Vérifiez le format du fichier.");
            console.error("Erreur de parsing CSV:", error);
        }
    };
    
    // --- Étape 2: Commissions & Remises ---

    const populateCommissionTable = () => {
        commissionTableBody.innerHTML = '';
        partnersData.forEach(partner => {
            const row = document.createElement('tr');
            
            // Cellule Nom du partenaire
            const nameCell = document.createElement('td');
            nameCell.textContent = partner.name;
            row.appendChild(nameCell);
            
            // Cellule Commission
            const commissionCell = document.createElement('td');
            if (partner.name !== 'TOUS MES PLANS') {
                const input = document.createElement('input');
                input.type = 'number';
                input.min = '0';
                input.max = '100';
                input.step = '0.1';
                input.value = commissionRates[partner.name] || 0;
                input.className = 'commission-input';
                input.addEventListener('change', (e) => {
                    commissionRates[partner.name] = parseFloat(e.target.value) || 0;
                });
                commissionCell.appendChild(input);
            } else {
                 commissionCell.textContent = "N/A";
            }
            row.appendChild(commissionCell);

            // Cellule Activer Remise (Checkbox)
            const enabledCell = document.createElement('td');
            if (partner.name !== 'TOUS MES PLANS') {
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.checked = discountSettings[partner.name]?.enabled || false;
                checkbox.addEventListener('change', (e) => {
                    discountSettings[partner.name].enabled = e.target.checked;
                });
                enabledCell.style.textAlign = 'center';
                enabledCell.appendChild(checkbox);
            } else {
                enabledCell.textContent = "N/A";
            }
            row.appendChild(enabledCell);
            
            // Cellule Pourcentage Remise
            const percentageCell = document.createElement('td');
            if (partner.name !== 'TOUS MES PLANS') {
                const input = document.createElement('input');
                input.type = 'number';
                input.min = '0';
                input.max = '100';
                input.step = '0.1';
                input.value = discountSettings[partner.name]?.percentage || 0;
                input.className = 'commission-input';
                input.addEventListener('change', (e) => {
                    discountSettings[partner.name].percentage = parseFloat(e.target.value) || 0;
                });
                percentageCell.appendChild(input);
            } else {
                percentageCell.textContent = "N/A";
            }
            row.appendChild(percentageCell);

            // Cellule Exclusions
            const exclusionsCell = document.createElement('td');
            if (partner.name !== 'TOUS MES PLANS') {
                const input = document.createElement('input');
                input.type = 'text';
                input.placeholder = 'Ex: PKG, PROMO';
                input.value = (discountSettings[partner.name]?.excludePlansContaining || []).join(', ');
                input.className = 'commission-input-text';
                input.addEventListener('input', (e) => {
                    discountSettings[partner.name].excludePlansContaining = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
                });
                exclusionsCell.appendChild(input);
            } else {
                exclusionsCell.textContent = "N/A";
            }
            row.appendChild(exclusionsCell);
            
            commissionTableBody.appendChild(row);
        });
    };

    // --- Étape 3: Catégories de Chambres ---

    const setupRoomManagement = () => {
        addRoomBtn.addEventListener('click', handleAddRoom);
        newRoomInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                handleAddRoom();
            }
        });
    };

    const handleAddRoom = () => {
        const roomName = newRoomInput.value.trim();
        if (roomName && !roomCategories.includes(roomName)) {
            roomCategories.push(roomName);
            renderRoomList();
            newRoomInput.value = '';
            newRoomInput.focus();
        }
    };
    
    const renderRoomList = () => {
        roomList.innerHTML = '';
        roomCategories.forEach(name => {
            const li = document.createElement('li');
            li.className = 'room-item';
            
            const span = document.createElement('span');
            span.textContent = name;
            li.appendChild(span);
            
            const deleteBtn = document.createElement('button');
            deleteBtn.textContent = 'Supprimer';
            deleteBtn.className = 'btn btn-danger';
            deleteBtn.addEventListener('click', () => {
                roomCategories = roomCategories.filter(r => r !== name);
                renderRoomList();
            });
            li.appendChild(deleteBtn);
            roomList.appendChild(li);
        });
    };

    // --- Étape 4: Génération JSON ---

    const buildFinalConfigObject = () => {
        const config = {
            partners: {},
            displayOrder: {
                rooms: roomCategories,
                plans: []
            }
        };

        partnersData.forEach(partner => {
            if (partner.name === 'TOUS MES PLANS') {
                config.displayOrder.plans = partner.plans;
                return; // Passer à l'itération suivante
            }

            const partnerDiscountSettings = discountSettings[partner.name] || { enabled: false, percentage: 0, excludePlansContaining: [] };

            const partnerConfig = {
                commission: commissionRates[partner.name] || 0,
                codes: partner.plans.map(planString => {
                    const match = planString.match(/\(([^)]+)\)/);
                    return match ? match[1] : planString;
                })
            };
            
            // Ajouter la section defaultDiscount uniquement si elle est activée
            if(partnerDiscountSettings.enabled) {
                partnerConfig.defaultDiscount = {
                    percentage: partnerDiscountSettings.percentage,
                    excludePlansContaining: partnerDiscountSettings.excludePlansContaining
                };
            }

            config.partners[partner.name] = partnerConfig;
        });
        
        return config;
    };

    const generateJsonPreview = () => {
        const config = buildFinalConfigObject();
        jsonPreview.textContent = JSON.stringify(config, null, 2);
    };

    downloadJsonBtn.addEventListener('click', () => {
        const config = buildFinalConfigObject();
        const jsonString = JSON.stringify(config, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = 'config_simulateur_hotel.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    });

    // --- Initialisation ---
    const init = () => {
        updateStepIndicator(1);
        setupCsvImport();
        setupRoomManagement();
    };

    init();
});