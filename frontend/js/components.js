// Reusable UI Components Helper (Charts, Chatbot, Map Mockups)
const UIComponents = {
    // Simple custom Canvas Chart Drawer to avoid heavy external CDNs
    drawBloodChart(canvasId, labels, actualData, predictedData, lowerConfidenceData = null, upperConfidenceData = null) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        // Adjust for high-res screens
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);

        const width = rect.width;
        const height = rect.height;
        const padding = { top: 30, right: 30, bottom: 40, left: 40 };

        // Clear Canvas
        ctx.clearRect(0, 0, width, height);

        // Find max element (including confidence peak if present)
        const allVals = [...actualData, ...predictedData];
        if (upperConfidenceData) allVals.push(...upperConfidenceData);
        const maxVal = Math.max(...allVals, 10) * 1.25;

        // Draw axes and grids
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1;
        ctx.font = "10px sans-serif";
        ctx.fillStyle = "#64748b";

        const numGridLines = 5;
        for (let i = 0; i <= numGridLines; i++) {
            const y = padding.top + ((height - padding.top - padding.bottom) / numGridLines) * i;
            const val = Math.round(maxVal - (maxVal / numGridLines) * i);

            // Grid line
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(width - padding.right, y);
            ctx.stroke();

            // Label
            ctx.fillText(val, 10, y + 4);
        }

        // Draw X-axis Labels
        const totalPoints = labels.length;
        const pointWidth = (width - padding.left - padding.right) / (totalPoints - 1);
        labels.forEach((label, i) => {
            const x = padding.left + i * pointWidth;
            ctx.save();
            ctx.translate(x, height - padding.bottom + 15);
            ctx.textAlign = "center";
            ctx.fillText(label, 0, 0);
            ctx.restore();
        });

        // Helper to plot points
        const getXY = (index, val) => {
            const x = padding.left + index * pointWidth;
            const y = height - padding.bottom - ((val / maxVal) * (height - padding.top - padding.bottom));
            return { x, y };
        };

        // Plot Actual Data (solid blue line)
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 3;
        ctx.beginPath();
        actualData.forEach((val, i) => {
            const { x, y } = getXY(i, val);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Plot points for Actual Data
        ctx.fillStyle = "#475569";
        actualData.forEach((val, i) => {
            const { x, y } = getXY(i, val);
            ctx.beginPath();
            ctx.arc(x, y, 5, 0, Math.PI * 2);
            ctx.fill();
        });

        const totalActualPoints = actualData.length;
        const lastActual = actualData[totalActualPoints - 1];
        const lastActualXY = getXY(totalActualPoints - 1, lastActual);

        // Plot Confidence Interval Shaded Area (beautiful light red fill)
        if (lowerConfidenceData && upperConfidenceData && lowerConfidenceData.length === predictedData.length && upperConfidenceData.length === predictedData.length) {
            ctx.fillStyle = "rgba(229, 57, 53, 0.06)";
            ctx.beginPath();
            ctx.moveTo(lastActualXY.x, lastActualXY.y);

            upperConfidenceData.forEach((val, i) => {
                const { x, y } = getXY(totalActualPoints + i, val);
                ctx.lineTo(x, y);
            });

            for (let i = lowerConfidenceData.length - 1; i >= 0; i--) {
                const val = lowerConfidenceData[i];
                const { x, y } = getXY(totalActualPoints + i, val);
                ctx.lineTo(x, y);
            }

            ctx.lineTo(lastActualXY.x, lastActualXY.y);
            ctx.closePath();
            ctx.fill();

            // Draw dotted lines for bounds
            ctx.strokeStyle = "rgba(229, 57, 53, 0.3)";
            ctx.lineWidth = 1;
            ctx.setLineDash([2, 3]);

            ctx.beginPath();
            ctx.moveTo(lastActualXY.x, lastActualXY.y);
            upperConfidenceData.forEach((val, i) => {
                const { x, y } = getXY(totalActualPoints + i, val);
                ctx.lineTo(x, y);
            });
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(lastActualXY.x, lastActualXY.y);
            lowerConfidenceData.forEach((val, i) => {
                const { x, y } = getXY(totalActualPoints + i, val);
                ctx.lineTo(x, y);
            });
            ctx.stroke();

            ctx.setLineDash([]);
        }

        // Plot Predicted Demand (dashed red line starting from the last actual index)
        ctx.strokeStyle = "#e53935";
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(lastActualXY.x, lastActualXY.y);

        predictedData.forEach((val, i) => {
            const { x, y } = getXY(totalActualPoints + i, val);
            ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.setLineDash([]); // Reset dash

        // Draw points for predictions
        ctx.fillStyle = "#e53935";
        predictedData.forEach((val, i) => {
            const { x, y } = getXY(totalActualPoints + i, val);
            ctx.beginPath();
            ctx.arc(x, y, 5, 0, Math.PI * 2);
            ctx.fill();
        });
    },

    // Simple custom Bar Chart for inventory levels
    drawInventoryChart(canvasId, bloodGroups, stockValues) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);

        const width = rect.width;
        const height = rect.height;
        const padding = { top: 20, right: 20, bottom: 40, left: 30 };

        ctx.clearRect(0, 0, width, height);

        const maxVal = Math.max(...stockValues, 10) * 1.15;
        const graphHeight = height - padding.top - padding.bottom;
        const graphWidth = width - padding.left - padding.right;

        // Draw Y-axis grid
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1;
        ctx.fillStyle = "#64748b";
        ctx.font = "10px sans-serif";

        const numGridLines = 4;
        for (let i = 0; i <= numGridLines; i++) {
            const y = padding.top + (graphHeight / numGridLines) * i;
            const val = Math.round(maxVal - (maxVal / numGridLines) * i);
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(width - padding.right, y);
            ctx.stroke();
            ctx.fillText(val, 5, y + 4);
        }

        // Draw Bars
        const numBars = bloodGroups.length;
        const barcodeWidth = graphWidth / numBars;
        const barPadding = 12;

        bloodGroups.forEach((group, i) => {
            const val = stockValues[i];
            const barH = (val / maxVal) * graphHeight;
            const x = padding.left + i * barcodeWidth + barPadding;
            const y = height - padding.bottom - barH;
            const w = barcodeWidth - barPadding * 2;

            // Draw Bar filled with gradient
            const grad = ctx.createLinearGradient(x, y, x, y + barH);
            grad.addColorStop(0, "#e53935"); // Primary red
            grad.addColorStop(1, "#fca5a5"); // Rose
            ctx.fillStyle = grad;

            // Rounded corners on top of bars
            const radius = 6;
            ctx.beginPath();
            ctx.moveTo(x, y + barH);
            ctx.lineTo(x, y + radius);
            ctx.quadraticCurveTo(x, y, x + radius, y);
            ctx.lineTo(x + w - radius, y);
            ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
            ctx.lineTo(x + w, y + barH);
            ctx.closePath();
            ctx.fill();

            // Label
            ctx.fillStyle = "#0f172a";
            ctx.font = "bold 11px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(group, x + w / 2, height - padding.bottom + 18);

            // Value above bar
            ctx.fillText(val, x + w / 2, y - 6);
        });
    },

    // Binder for chatbot page UI
    bindChatbot(messagesContainerId, inputId, sendBtnId) {
        const container = document.getElementById(messagesContainerId);
        const input = document.getElementById(inputId);
        const sendBtn = document.getElementById(sendBtnId);

        if (!container || !input || !sendBtn) return;

        const appendMessage = (text, sender) => {
            const msg = document.createElement("div");
            msg.className = `chat-msg ${sender}`;
            msg.innerHTML = text;
            container.appendChild(msg);
            container.scrollTop = container.scrollHeight;
        };

        const sendMessage = async () => {
            const text = input.value.trim();
            if (!text) return;

            appendMessage(text, "user");
            input.value = "";

            // Show temporary loading indicator
            const typing = document.createElement("div");
            typing.className = "chat-msg bot typing-msg";
            typing.innerText = "Thinking...";
            container.appendChild(typing);
            container.scrollTop = container.scrollHeight;

            try {
                const res = await API.post("/api/ai/chat", { message: text });
                typing.remove();
                appendMessage(res.reply, "bot");
            } catch (err) {
                typing.remove();
                appendMessage("Sorry, I am having trouble connecting. Details: " + err.message, "bot");
            }
        };

        sendBtn.onclick = sendMessage;
        input.onkeypress = (e) => {
            if (e.key === "Enter") sendMessage();
        };
    },

    // Mock Google map pin placement
    drawMapLocation(mapContainerId, markers = []) {
        const map = document.getElementById(mapContainerId);
        if (!map) return;

        // Clear children, keep background
        map.innerHTML = '<div class="map-background"></div>';

        // Add markers
        markers.forEach(mark => {
            // Pick a coordinate between 10% and 90%
            const pin = document.createElement("div");
            pin.className = "map-pin";
            pin.style.top = `${mark.y}%`;
            pin.style.left = `${mark.x}%`;

            // Tooltip or name bubble
            const label = document.createElement("div");
            label.className = "map-label-bubble";
            label.style.position = "absolute";
            label.style.background = "#0f172a";
            label.style.color = "white";
            label.style.padding = "4px 8px";
            label.style.borderRadius = "4px";
            label.style.fontSize = "10px";
            label.style.top = "-22px";
            label.style.left = "-10px";
            label.style.whiteSpace = "nowrap";
            label.innerText = `${mark.label} (${mark.group})`;

            pin.appendChild(label);
            map.appendChild(pin);
        });
    }
};

window.UIComponents = UIComponents;
