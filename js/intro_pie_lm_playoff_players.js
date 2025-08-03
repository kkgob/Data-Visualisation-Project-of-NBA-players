document.addEventListener("DOMContentLoaded", function () {
    const width = 400, height = 400, radius = Math.min(width, height) / 2;

    const svg = d3.select("#intro-pie-chart-playoffs")
        .append("svg")
        .attr("viewBox", `0 0 ${width} ${height + 80}`)
        .attr("preserveAspectRatio", "xMidYMid meet")
        .style("width", "100%")
        .style("height", "auto")
        .style("background", "none")
        .style("border", "none")
        .append("g")
        .attr("transform", `translate(${width / 2}, ${height / 2})`);

    const pie = d3.pie().value(d => d.value).sort(null);
    const arc = d3.arc().innerRadius(0).outerRadius(radius);

    const tooltip = d3.select("body")
        .append("div")
        .style("position", "absolute")
        .style("background", "#fff")
        .style("padding", "6px")
        .style("border", "1px solid #ccc")
        .style("border-radius", "4px")
        .style("pointer-events", "none")
        .style("font-size", "12px")
        .style("display", "none");

    const color = d3.scaleOrdinal()
        .domain(["No Load Management (GP≥65)", "Load Management (GP<65)"])
        .range(["#f06292", "#ffb74d"]);

    let hasAnimated = false;

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting && !hasAnimated) {
                hasAnimated = true;
                renderPieChart();
            }
        });
    }, {
        threshold: 0.5
    });

    observer.observe(document.querySelector("#intro-pie-chart-playoffs"));

    function renderPieChart() {
        d3.csv("data/2023_24_playoff_players.csv").then(data => {
            const gpCounts = {
                "No Load Management (GP≥65)": 0,
                "Load Management (GP<65)": 0
            };
            const examples = {
                "No Load Management (GP≥65)": [],
                "Load Management (GP<65)": []
            };

            data.forEach(d => {
                const games = +d.GP;
                if (!isNaN(games)) {
                    if (games >= 65) {
                        gpCounts["No Load Management (GP≥65)"]++;
                        examples["No Load Management (GP≥65)"].push({ name: d.PLAYER_NAME, games });
                    } else {
                        gpCounts["Load Management (GP<65)"]++;
                        examples["Load Management (GP<65)"].push({ name: d.PLAYER_NAME, games });
                    }
                }
            });

            for (let key in examples) {
                examples[key] = examples[key]
                    .sort((a, b) => b.games - a.games)
                    .slice(0, 10)
                    .map(p => `${p.name} (${p.games})`);
            }

            const formattedData = Object.entries(gpCounts).map(([key, value]) => ({ key, value }));
            const pieData = pie(formattedData);

            svg.selectAll("path")
                .data(pieData)
                .join("path")
                .attr("fill", d => color(d.data.key))
                .style("stroke", "white")
                .style("stroke-width", "2px")
                .style("opacity", 1)
                .transition()
                .duration(1000)
                .attrTween("d", function(d) {
                    const i = d3.interpolate({ startAngle: 0, endAngle: 0 }, d);
                    return function(t) {
                        return arc(i(t));
                    };
                });

            svg.selectAll("path")
                .on("mouseover", (event, d) => {
                    svg.selectAll("path").style("opacity", 0.3);
                    d3.select(event.currentTarget).style("opacity", 1);
                    const total = d3.sum(pieData, d => d.data.value);
                    tooltip.style("display", "block")
                        .html(`<strong>${d.data.key}</strong><br/>
                               Total: ${d.data.value}<br/>
                               ${examples[d.data.key].join("<br/>")}`);
                })
                .on("mousemove", (event) => {
                    tooltip.style("left", (event.pageX + 10) + "px")
                        .style("top", (event.pageY + 10) + "px");
                })
                .on("mouseout", (event) => {
                    svg.selectAll("path").style("opacity", 1);
                    tooltip.style("display", "none");
                });

            svg.selectAll("text")
                .data(pieData)
                .join("text")
                .attr("transform", d => `translate(${arc.centroid(d)})`)
                .attr("text-anchor", "middle")
                .style("font-size", "16px")
                .style("font-weight", "bold")
                .style("fill", "#222")
                .each(function(d) {
                    const percent = ((d.data.value / d3.sum(pieData, d => d.data.value)) * 100).toFixed(1);
                    const label = d.data.key.includes("No") ? "No Load Management" : "Load Management";
                    d3.select(this)
                        .text(null)
                        .append("tspan")
                        .attr("x", 0)
                        .attr("dy", "-0.4em")
                        .text(label)
                        .append("tspan")
                        .attr("x", 0)
                        .attr("dy", "1.2em")
                        .text(`${percent}%`);
                });

            const legend = svg.append("g")
                .attr("transform", `translate(${-radius}, ${radius + 30})`);

            const categories = Object.keys(gpCounts);
            categories.forEach((key, i) => {
                const legendRow = legend.append("g")
                    .attr("transform", `translate(10, ${i * 20})`);

                legendRow.append("rect")
                    .attr("width", 15)
                    .attr("height", 15)
                    .attr("fill", color(key));

                legendRow.append("text")
                    .attr("x", 20)
                    .attr("y", 12)
                    .style("font-size", "12px")
                    .text(key);
            });

            svg.append("text")
                .attr("x", 0)
                .attr("y", -radius - 30)
                .attr("text-anchor", "middle")
                .style("font-size", "20px")
                .style("font-weight", "bold")
                .text("Load Management Breakdown (Playoffs)");
        });
    }
});