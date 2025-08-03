document.addEventListener("DOMContentLoaded", function () {
    const width = 650;
    const height = 400;
    const margin = { top: 50, right: 50, bottom: 70, left: 90 };

    const container = document.getElementById("scatterplot-container-BPM-playoffs");
    // Create a shared parent container for both checkboxes, side by side
    const toggleContainer = document.createElement("div");
    toggleContainer.id = "checkbox-toggle-container";
    toggleContainer.style.marginBottom = "10px";
    toggleContainer.style.display = "flex";
    toggleContainer.style.justifyContent = "center";
    toggleContainer.style.gap = "20px";  // Adds spacing between checkboxes


    // Insert the player role checkboxes dynamically
    const roles = ["Star", "Starter", "Role Player", "End of Bench"];
    const roleCheckboxContainer = document.createElement("div");
    roleCheckboxContainer.id = "role-checkbox-container";
    roleCheckboxContainer.style.display = "flex";
    roleCheckboxContainer.style.justifyContent = "center";
    roleCheckboxContainer.style.flexWrap = "wrap";
    roleCheckboxContainer.style.marginTop = "10px";
    roleCheckboxContainer.style.gap = "12px";

    const roleCheckboxes = {};

    // Role color mapping for checkboxes
    const roleColors = {
        "Star": "#1E88E5",
        "Starter": "#43A047",
        "Role Player": "#FB8C00",
        "End of Bench": "#8E24AA"
    };
    roles.forEach(role => {
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.id = `role-${role}`;
        checkbox.checked = true;

        const label = document.createElement("label");
        label.htmlFor = `role-${role}`;
        label.style.color = "#333";
        label.style.fontSize = "13px";
        label.style.display = "flex";
        label.style.alignItems = "center";
        label.style.gap = "5px";

        const colorBox = document.createElement("span");
        colorBox.style.display = "inline-block";
        colorBox.style.width = "12px";
        colorBox.style.height = "12px";
        // Use custom colors for each role
        colorBox.style.backgroundColor = roleColors[role];
        colorBox.style.border = "1px solid #ccc";

        label.appendChild(checkbox);
        label.appendChild(colorBox);
        label.appendChild(document.createTextNode(role));
        roleCheckboxContainer.appendChild(label);

        roleCheckboxes[role] = checkbox;
    });

    container.parentNode.insertBefore(toggleContainer, container);
    toggleContainer.parentNode.insertBefore(roleCheckboxContainer, toggleContainer.nextSibling);

    d3.csv("data/playoff_performance.csv").then(data => {
        data.forEach(d => {
            d.PLAYER_NAME = d["PLAYER_NAME"];
            d.Player_Role = d["Player_Role"];
            d.PTS = +d["PTS"];
            d.AST = +d["AST"];
            d.TRB = +d["TRB"];
            d.STL = +d["STL"];
            d.BLK = +d["BLK"];
            d.AVG_MIN_PER_GAME = +d["MP"];
            d.BPM = (d.PTS + d.AST + d.TRB + d.STL + d.BLK) / 5;
            d.BPM_WEIGHTED = +((d.PTS * 1.0 + d.AST * 1.2 + d.TRB * 1.1 + d.STL * 1.3 + d.BLK * 1.3) / 5);
        });

        d3.csv("data/2023_24_playoff_players.csv").then(playoffData => {
            // Filtering logic for roles and weighted toggle
            function renderChartsWrapper(fullData) {
                d3.select("#boxplot-container-BPM-playoffs").html("");
                d3.select("#scatterplot-container-BPM-playoffs").selectAll("svg").remove();
                const selectedRoles = roles.filter(role => roleCheckboxes[role].checked);
                const filtered = fullData.filter(d => selectedRoles.includes(d.Player_Role));
                renderCharts(filtered);
            }

            // Add event listeners for each role checkbox
            roles.forEach(role => {
                roleCheckboxes[role].addEventListener("change", () => {
                    renderChartsWrapper(data);
                });
            });

            renderChartsWrapper(data);
        });
    });

    function renderCharts(data) {
        // Role color mapping for chart
        const roleColors = {
            "Star": "#1E88E5",
            "Starter": "#43A047",
            "Role Player": "#FB8C00",
            "End of Bench": "#8E24AA",
            "Unknown": "#BDBDBD"
        };
        const color = d3.scaleOrdinal()
            .domain(Object.keys(roleColors))
            .range(Object.values(roleColors));

        // Consistent stats logic for both boxplot and scatterplot
        const stats = ["AVG_MIN_PER_GAME", "BPM", "BPM_WEIGHTED"];
        const selectedRole = "Star";
        const roleFiltered = data.filter(d => d.Player_Role === selectedRole);

        // Box plot for Star role, for both stats
        const boxSvg = d3.select("#boxplot-container-BPM-playoffs")
            .append("svg")
            .attr("viewBox", "0 -20 450 420")
            .attr("preserveAspectRatio", "xMidYMid meet")
            .attr("width", 450)
            .attr("height", 400)
            .style("display", "block")
            .style("margin", "0 auto")
            .style("background", "none")
            .style("border", "none");

        stats.forEach((stat, index) => {
            roleFiltered.forEach(d => d[stat] = +d[stat]);
            const statData = roleFiltered.map(d => d[stat]).filter(v => !isNaN(v)).sort(d3.ascending);
            const q1 = d3.quantile(statData, 0.25);
            const median = d3.quantile(statData, 0.5);
            const q3 = d3.quantile(statData, 0.75);
            const iqr = q3 - q1;
            const min = d3.min(statData.filter(d => d >= q1 - 1.5 * iqr));
            const max = d3.max(statData.filter(d => d <= q3 + 1.5 * iqr));

            const g = boxSvg.append("g")
                .attr("transform", `translate(${index * 150}, 0)`);

            const x = 90;
            const yScale = d3.scaleLinear()
                .domain([0, d3.max(statData)])
                .range([290, 20]);

            const yAxis = d3.axisLeft(yScale).ticks(5);

            g.append("g")
                .attr("transform", "translate(40, 0)")
                .call(yAxis);

            let statLabel;
            if (stat === "BPM") {
                statLabel = "Unweighted BPM";
            } else if (stat === "BPM_WEIGHTED") {
                statLabel = "Weighted BPM";
            } else {
                statLabel = stat.replace("AVG_", "").replace("_PER_GAME", "").replace("_", " ");
            }
            g.append("text")
                .attr("transform", "rotate(-90)")
                .attr("x", -150)
                .attr("y", 20)
                .attr("text-anchor", "middle")
                .style("font-size", "13px")
                .style("font-weight", "bold")
                .text(statLabel);

            g.append("line")
                .attr("x1", x)
                .attr("x2", x)
                .attr("y1", yScale(min))
                .attr("y2", yScale(max))
                .attr("stroke", "black");

            g.append("rect")
                .attr("x", x - 15)
                .attr("y", yScale(q3))
                .attr("width", 30)
                .attr("height", yScale(q1) - yScale(q3))
                .attr("fill", color(selectedRole))
                .attr("stroke", "black");

            g.append("line")
                .attr("x1", x - 30)
                .attr("x2", x + 30)
                .attr("y1", yScale(median))
                .attr("y2", yScale(median))
                .attr("stroke", "black");

            g.append("line")
                .attr("x1", x - 20)
                .attr("x2", x + 20)
                .attr("y1", yScale(min))
                .attr("y2", yScale(min))
                .attr("stroke", "black");

            g.append("line")
                .attr("x1", x - 20)
                .attr("x2", x + 20)
                .attr("y1", yScale(max))
                .attr("y2", yScale(max))
                .attr("stroke", "black");
        });

        // Scatterplot y-axis: use stats[1] for y variable ("BPM")
        const yStat = "BPM";
        const yExtent = d3.extent(data, d => d[yStat]);
        const y = d3.scaleLinear()
            .domain([yExtent[0] - 1, yExtent[1] + 1])
            .range([height - margin.bottom, margin.top]);

        const x = d3.scaleLinear()
            .domain(d3.extent(data, d => d.AVG_MIN_PER_GAME))
            .range([margin.left, width - margin.right]);

        const defaultRole = "Star";

        const svg = d3.select("#scatterplot-container-BPM-playoffs")
            .append("svg")
            .attr("width", width)
            .attr("height", height)
            .style("background", "none")
            .style("border", "none");

        svg.append("g")
            .attr("transform", `translate(0,${height - margin.bottom})`)
            .call(d3.axisBottom(x));

        svg.append("g")
            .attr("transform", `translate(${margin.left},0)`)
            .call(d3.axisLeft(y));

        svg.append("text")
            .attr("x", width / 2)
            .attr("y", height - 30)
            .attr("text-anchor", "middle")
            .text("Average Minutes (MP) in Playoffs");

        svg.append("text")
            .attr("transform", "rotate(-90)")
            .attr("x", -height / 2)
            .attr("y", 30)
            .attr("text-anchor", "middle")
            .text("Unweighted BPM");

        const tooltip = d3.select("body")
            .append("div")
            .style("position", "absolute")
            .style("background", "#fff")
            .style("padding", "6px 10px")
            .style("border", "1px solid #ccc")
            .style("border-radius", "4px")
            .style("font-size", "12px")
            .style("pointer-events", "none")
            .style("display", "none");

        svg.selectAll("circle")
            .data(data)
            .join("circle")
            .attr("cx", d => x(d.AVG_MIN_PER_GAME))
            .attr("cy", d => y(d[yStat]))
            .attr("r", 4)
            .attr("fill", d => color(d.Player_Role || "Unknown"))
            .attr("opacity", 0.8)
            .on("mouseover", function (event, d) {
                tooltip.style("display", "block")
                    .html(`<strong>${d.PLAYER_NAME}</strong><br>Role: ${d.Player_Role}<br>Unweighted BPM: ${d[yStat].toFixed(2)}<br>Avg MP: ${d.AVG_MIN_PER_GAME}`);
                svg.selectAll("circle")
                    .attr("opacity", c => c === d ? 0.8 : 0.2);
            })
            .on("mousemove", function (event) {
                tooltip.style("left", (event.pageX + 10) + "px")
                    .style("top", (event.pageY - 28) + "px");
            })
            .on("mouseout", function () {
                tooltip.style("display", "none");
                svg.selectAll("circle")
                    .attr("opacity", 0.8);
            })
            .on("click", function (event, d) {
                updateBoxPlot(d.Player_Role, d);
            });

        // Weighted BPM Scatterplot
        const yStatWeighted = "BPM_WEIGHTED";
        const yExtentWeighted = d3.extent(data, d => d[yStatWeighted]);
        const yWeighted = d3.scaleLinear()
            .domain([yExtentWeighted[0] - 1, yExtentWeighted[1] + 1])
            .range([height - margin.bottom, margin.top]);

        const svgWeighted = d3.select("#scatterplot-container-BPM-playoffs")
            .append("svg")
            .attr("width", width)
            .attr("height", height)
            .style("background", "none")
            .style("border", "none")
            .style("margin-left", "20px");

        svgWeighted.append("g")
            .attr("transform", `translate(0,${height - margin.bottom})`)
            .call(d3.axisBottom(x));

        svgWeighted.append("g")
            .attr("transform", `translate(${margin.left},0)`)
            .call(d3.axisLeft(yWeighted));

        svgWeighted.append("text")
            .attr("x", width / 2)
            .attr("y", height - 30)
            .attr("text-anchor", "middle")
            .text("Average Minutes (MP) in Playoffs");

        svgWeighted.append("text")
            .attr("transform", "rotate(-90)")
            .attr("x", -height / 2)
            .attr("y", 30)
            .attr("text-anchor", "middle")
            .text("Weighted BPM");

        svgWeighted.selectAll("circle")
            .data(data)
            .join("circle")
            .attr("cx", d => x(d.AVG_MIN_PER_GAME))
            .attr("cy", d => yWeighted(d[yStatWeighted]))
            .attr("r", 4)
            .attr("fill", d => color(d.Player_Role || "Unknown"))
            .attr("opacity", 0.8)
            .on("mouseover", function (event, d) {
                tooltip.style("display", "block")
                    .html(`<strong>${d.PLAYER_NAME}</strong><br>Role: ${d.Player_Role}<br>Weighted BPM: ${d[yStatWeighted].toFixed(2)}<br>Avg MP: ${d.AVG_MIN_PER_GAME}`);
                svgWeighted.selectAll("circle")
                    .attr("opacity", c => c === d ? 0.8 : 0.2);
            })
            .on("mousemove", function (event) {
                tooltip.style("left", (event.pageX + 10) + "px")
                    .style("top", (event.pageY - 28) + "px");
            })
            .on("mouseout", function () {
                tooltip.style("display", "none");
                svgWeighted.selectAll("circle")
                    .attr("opacity", 0.8);
            })
            .on("click", function (event, d) {
                updateBoxPlot(d.Player_Role, d);
            });


        function updateBoxPlot(role, playerData) {
            d3.select("#boxplot-container-BPM-playoffs").html("");
            // Create the SVG first so we can add text at the top
            const boxSvg = d3.select("#boxplot-container-BPM-playoffs")
                .append("svg")
                .attr("viewBox", "0 -20 450 420")
                .attr("preserveAspectRatio", "xMidYMid meet")
                .attr("width", 450)
                .attr("height", 400)
                .style("display", "block")
                .style("margin", "0 auto")
                .style("background", "none")
                .style("border", "none");

            if (playerData) {
                const playerStatsText = `${playerData.PLAYER_NAME}, ${playerData.PTS.toFixed(2)} PTS, ${playerData.TRB.toFixed(2)} REB, ${playerData.AST.toFixed(2)} AST, ${playerData.STL.toFixed(2)} STL, ${playerData.BLK.toFixed(2)} BLK`;
                boxSvg.append("text")
                    .attr("x", 225)
                    .attr("y", 10)
                    .attr("text-anchor", "middle")
                    .style("font-size", "13px")
                    .style("font-weight", "bold")
                    .text(playerStatsText);
            }

            const stats = ["AVG_MIN_PER_GAME", "BPM", "BPM_WEIGHTED"];
            const roleFiltered = data.filter(p => p.Player_Role === role);

            stats.forEach((stat, index) => {
                roleFiltered.forEach(p => p[stat] = +p[stat]);
                const statData = roleFiltered.map(p => p[stat]).filter(v => !isNaN(v)).sort(d3.ascending);
                const q1 = d3.quantile(statData, 0.25);
                const median = d3.quantile(statData, 0.5);
                const q3 = d3.quantile(statData, 0.75);
                const iqr = q3 - q1;
                const min = d3.min(statData.filter(p => p >= q1 - 1.5 * iqr));
                const max = d3.max(statData.filter(p => p <= q3 + 1.5 * iqr));

                const g = boxSvg.append("g")
                    .attr("transform", `translate(${index * 150}, 0)`);

                const x = 90;
                const yScale = d3.scaleLinear()
                    .domain([0, d3.max(statData)])
                    .range([290, 20]);

                const yAxis = d3.axisLeft(yScale).ticks(5);
                g.append("g")
                    .attr("transform", "translate(40, 0)")
                    .call(yAxis);

                let statLabel;
                if (stat === "BPM") {
                    statLabel = "Unweighted BPM";
                } else if (stat === "BPM_WEIGHTED") {
                    statLabel = "Weighted BPM";
                } else {
                    statLabel = stat.replace("AVG_", "").replace("_PER_GAME", "").replace("_", " ");
                }
                g.append("text")
                    .attr("transform", "rotate(-90)")
                    .attr("x", -150)
                    .attr("y", 20)
                    .attr("text-anchor", "middle")
                    .style("font-size", "13px")
                    .style("font-weight", "bold")
                    .text(statLabel);

                // Display exact value and unit at the bottom (only if playerData is provided)
                if (playerData) {
                    const val = +playerData[stat];
                    if (!isNaN(val)) {
                        g.append("text")
                            .attr("x", x)
                            .attr("y", 330)
                            .attr("text-anchor", "middle")
                            .style("font-size", "12px")
                            .style("fill", "black")
                            .text(`${val.toFixed(2)} ${statLabel}`);
                    }
                }

                g.append("line")
                    .attr("x1", x)
                    .attr("x2", x)
                    .attr("y1", yScale(min))
                    .attr("y2", yScale(max))
                    .attr("stroke", "black");

                g.append("rect")
                    .attr("x", x - 15)
                    .attr("y", yScale(q3))
                    .attr("width", 30)
                    .attr("height", yScale(q1) - yScale(q3))
                    .attr("fill", color(role) || color(defaultRole))
                    .attr("stroke", "black");

                g.append("line")
                    .attr("x1", x - 30)
                    .attr("x2", x + 30)
                    .attr("y1", yScale(median))
                    .attr("y2", yScale(median))
                    .attr("stroke", "black");

                g.append("line")
                    .attr("x1", x - 20)
                    .attr("x2", x + 20)
                    .attr("y1", yScale(min))
                    .attr("y2", yScale(min))
                    .attr("stroke", "black");

                g.append("line")
                    .attr("x1", x - 20)
                    .attr("x2", x + 20)
                    .attr("y1", yScale(max))
                    .attr("y2", yScale(max))
                    .attr("stroke", "black");

                // Highlight the selected player's value if playerData is provided
                if (playerData) {
                    const val = +playerData[stat];
                    if (!isNaN(val)) {
                        g.append("circle")
                            .attr("cx", x)
                            .attr("cy", yScale(val))
                            .attr("r", 4)
                            .attr("fill", "red")
                            .attr("stroke", "black");
                        g.append("text")
                            .attr("x", x + 8)
                            .attr("y", yScale(val))
                            .attr("alignment-baseline", "middle")
                            .style("font-size", "12px")
                            .style("fill", "black")
                            .text(`${val.toFixed(2)}`);
                    }
                }
            });
        }
    }
});