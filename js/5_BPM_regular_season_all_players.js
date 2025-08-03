document.addEventListener("DOMContentLoaded", function () {
    const width = 650;
    const height = 400;
    const margin = { top: 50, right: 50, bottom: 70, left: 90 };

    const container = document.getElementById("scatterplot-container-BPM-regular-season");
    // Create a shared parent container for both checkboxes, side by side
    const toggleContainer = document.createElement("div");
    toggleContainer.id = "checkbox-toggle-container";
    toggleContainer.style.marginBottom = "10px";
    toggleContainer.style.display = "flex";
    toggleContainer.style.justifyContent = "center";
    toggleContainer.style.gap = "20px";  // Adds spacing between checkboxes

    const checkboxDiv = document.createElement("div");
    checkboxDiv.innerHTML = '<label><input type="checkbox" id="filterPlayoff"> Show Only Playoff Players</label>';

    const bpmToggleDiv = document.createElement("div");
    bpmToggleDiv.innerHTML = '<label><input type="checkbox" id="toggleWeightedBPM"> Use Weighted BPM</label>';

    toggleContainer.appendChild(checkboxDiv);
    toggleContainer.appendChild(bpmToggleDiv);
    container.parentNode.insertBefore(toggleContainer, container);

    d3.csv("data/2023_24_regular_season_players.csv").then(data => {
        data.forEach(d => {
            d.BPM = +d.BPM;
            d.AVG_MIN_PER_GAME = +d.AVG_MIN_PER_GAME;
            d.BPM_WEIGHTED = (d.AVG_PTS_PER_GAME * 1.0 + d.AVG_AST_PER_GAME * 1.2 + d.AVG_REB_PER_GAME * 1.1 + d.AVG_STL_PER_GAME * 1.3 + d.AVG_BLK_PER_GAME * 1.3)/5;
        });

        d3.csv("data/2023_24_playoff_players.csv").then(playoffData => {
            const playoffNames = new Set(playoffData.map(d => d.PLAYER_NAME));

            function filterData(fullData) {
                const checkbox = document.getElementById("filterPlayoff");
                return checkbox && checkbox.checked
                    ? fullData.filter(d => playoffNames.has(d.PLAYER_NAME))
                    : fullData;
            }

            function renderChartsWrapper(fullData) {
                d3.select("#boxplot-container-BPM-regular-season").html("");
                d3.select("#scatterplot-container-BPM-regular-season svg").remove();

                const filtered = filterData(fullData);
                const useWeighted = document.getElementById("toggleWeightedBPM").checked;
                renderCharts(filtered, useWeighted);
            }

            document.getElementById("filterPlayoff").addEventListener("change", () => {
                renderChartsWrapper(data);
            });

            document.getElementById("toggleWeightedBPM").addEventListener("change", () => {
                renderChartsWrapper(data);
            });

            renderChartsWrapper(data);
        });
    });

    function renderCharts(data, useWeightedBPM) {
        const color = d3.scaleOrdinal()
            .domain(["Star", "Starter", "Role Player", "End of Bench", "Unknown"])
            .range(["#1E88E5", "#43A047", "#FB8C00", "#8E24AA", "#BDBDBD"]);

        const stats = ["AVG_MIN_PER_GAME", useWeightedBPM ? "BPM_WEIGHTED" : "BPM"];
        const selectedRole = "Star";
        const roleFiltered = data.filter(d => d.Player_Role === selectedRole);

        const boxSvg = d3.select("#boxplot-container-BPM-regular-season")
            .append("svg")
            .attr("viewBox", "0 0 250 400")
            .attr("preserveAspectRatio", "xMidYMid meet")
            .attr("width", 250)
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
                .attr("transform", `translate(${index * 110}, 0)`);

            const x = 90;
            const yScale = d3.scaleLinear()
                .domain([0, d3.max(statData)])
                .range([290, 20]);

            const yAxis = d3.axisLeft(yScale).ticks(5);

            g.append("g")
                .attr("transform", "translate(40, 0)")
                .call(yAxis);

            const statLabel = stat.replace("AVG_", "").replace("_PER_GAME", "").replace("_", " ");
            g.append("text")
                .attr("x", x)
                .attr("y", 12)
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

        const yExtent = d3.extent(data, d => useWeightedBPM ? d.BPM_WEIGHTED : d.BPM);
        const y = d3.scaleLinear()
            .domain([yExtent[0] - 1, yExtent[1] + 1])
            .range([height - margin.bottom, margin.top]);

        const x = d3.scaleLinear()
            .domain(d3.extent(data, d => d.AVG_MIN_PER_GAME))
            .range([margin.left, width - margin.right]);

        const defaultRole = "Star";

        const svg = d3.select("#scatterplot-container-BPM-regular-season")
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
            .text("Average Minutes (MP) in Regular Season");

        svg.append("text")
            .attr("transform", "rotate(-90)")
            .attr("x", -height / 2)
            .attr("y", 30)
            .attr("text-anchor", "middle")
            .text(useWeightedBPM ? "Weighted Box Plus/Minus (BPM)" : "Uneeighted Box Plus/Minus (BPM)");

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
            .attr("cy", d => y(useWeightedBPM ? d.BPM_WEIGHTED : d.BPM))
            .attr("r", 4)
            .attr("fill", d => color(d.Player_Role || "Unknown"))
            .attr("opacity", 0.8)
            .on("mouseover", function (event, d) {
                tooltip.style("display", "block")
                    .html(`<strong>${d.PLAYER_NAME}</strong><br>Role: ${d.Player_Role}<br>${useWeightedBPM ? 'Weighted BPM' : 'BPM'}: ${useWeightedBPM ? d.BPM_WEIGHTED.toFixed(2) : d.BPM}<br>Avg MP: ${d.AVG_MIN_PER_GAME}`);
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
                svg.selectAll(".player-info-text").remove();
                const playerStats = `${d.PLAYER_NAME}, ${(+d.AVG_PTS_PER_GAME).toFixed(2)} PTS, ${(+d.AVG_REB_PER_GAME).toFixed(2)} REB, ${(+d.AVG_AST_PER_GAME).toFixed(2)} AST, ${(+d.AVG_STL_PER_GAME).toFixed(2)} STL, ${(+d.AVG_BLK_PER_GAME).toFixed(2)} BLK`;
                svg.append("text")
                    .attr("class", "player-info-text")
                    .attr("x", width / 2)
                    .attr("y", height - 10)
                    .attr("text-anchor", "middle")
                    .style("font-size", "13px")
                    .style("fill", "black")
                    .text(playerStats);
            });

        const roles = color.domain();

        const legend = svg.append("g")
            .attr("transform", `translate(${margin.left}, ${margin.top - 40})`);

        roles.forEach((role, i) => {
            const legendRow = legend.append("g")
                .attr("transform", `translate(${i * 140}, 0)`);

            legendRow.append("rect")
                .attr("width", 12)
                .attr("height", 12)
                .attr("fill", color(role));

            legendRow.append("text")
                .attr("x", 16)
                .attr("y", 10)
                .attr("font-size", "12px")
                .attr("fill", "#333")
                .text(role);
        });

        function updateBoxPlot(role, playerData) {
            d3.select("#boxplot-container-BPM-regular-season").html("");

            const stats = ["AVG_MIN_PER_GAME", useWeightedBPM ? "BPM_WEIGHTED" : "BPM"];
            const roleFiltered = data.filter(p => p.Player_Role === role);

            const boxSvg = d3.select("#boxplot-container-BPM-regular-season")
                .append("svg")
                .attr("viewBox", "0 0 250 400")
                .attr("preserveAspectRatio", "xMidYMid meet")
                .attr("width", 250)
                .attr("height", 400)
                .style("display", "block")
                .style("margin", "0 auto")
                .style("background", "none")
                .style("border", "none");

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
                    .attr("transform", `translate(${index * 110}, 0)`);

                const x = 90;
                const yScale = d3.scaleLinear()
                    .domain([0, d3.max(statData)])
                    .range([290, 20]);

                const yAxis = d3.axisLeft(yScale).ticks(5);
                g.append("g")
                    .attr("transform", "translate(40, 0)")
                    .call(yAxis);

                const statLabel = stat.replace("AVG_", "").replace("_PER_GAME", "").replace("_", " ");
                g.append("text")
                    .attr("x", x)
                    .attr("y", 12)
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