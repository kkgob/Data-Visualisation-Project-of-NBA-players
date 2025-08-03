document.addEventListener("DOMContentLoaded", function () {
    let hasAnimated = false;

    function pearsonCorrelation(x, y) {
        const filtered = x.map((xi, i) => [xi, y[i]])
            .filter(([xi, yi]) => !isNaN(xi) && !isNaN(yi));

        if (filtered.length === 0) return 0;

        const xs = filtered.map(d => d[0]);
        const ys = filtered.map(d => d[1]);

        const meanX = d3.mean(xs);
        const meanY = d3.mean(ys);

        const numerator = d3.sum(xs.map((d, i) => (d - meanX) * (ys[i] - meanY)));
        const denominator = Math.sqrt(
            d3.sum(xs.map(d => Math.pow(d - meanX, 2))) *
            d3.sum(ys.map(d => Math.pow(d - meanY, 2)))
        );

        return denominator === 0 ? 0 : numerator / denominator;
    }

    function drawHeatmap(matrix, labels) {
        const size = 40;
        const canvasSize = size * labels.length + 100;
        const svgWidth = canvasSize;
        const svgHeight = canvasSize + 60;

        const svg = d3.select("#heatmap-lm")
            .append("svg")
            .attr("width", canvasSize)
            .attr("height", canvasSize + 60)
            .attr("viewBox", `0 0 ${canvasSize} ${canvasSize + 60}`)
            .attr("preserveAspectRatio", "xMidYMid meet")
            .style("background", "none")
            .style("border", "none");

        svg.append("text")
            .attr("x", svgWidth / 2)
            .attr("y", -30)
            .attr("text-anchor", "middle")
            .style("font-size", "16px")
            .style("font-weight", "bold")
            .text("Correlation Heatmap (Star Players)");

        const g = svg.append("g")
            .attr("transform", `translate(${(canvasSize - size * labels.length) / 2}, 50)`);

        const color = d3.scaleSequential(d3.interpolateRdBu).domain([-1, 1]);

        const tooltip = d3.select("body").append("div")
            .style("position", "absolute")
            .style("background", "#fff")
            .style("padding", "5px 10px")
            .style("border", "1px solid #ccc")
            .style("border-radius", "4px")
            .style("font-size", "12px")
            .style("pointer-events", "none")
            .style("display", "none");

        g.selectAll("rect")
            .data(matrix)
            .join("rect")
            .attr("x", d => labels.indexOf(d.x) * size)
            .attr("y", d => labels.indexOf(d.y) * size)
            .attr("width", 0)
            .attr("height", 0)
            .attr("fill", d => color(d.value))
            .attr("stroke", "black")
            .attr("stroke-width", 0.5)
            .transition()
            .duration(800)
            .attr("width", size)
            .attr("height", size)
            .on("end", function() {
                d3.select(this)
                    .on("mouseover", function (event, d) {
                        g.selectAll("rect")
                            .style("opacity", r => (r.x === d.x || r.y === d.y) ? 1 : 0.3);

                        tooltip.style("display", "block")
                            .html(`<strong>${d.x} vs ${d.y}</strong><br>Corr: ${d.value.toFixed(2)}`);
                    })
                    .on("mousemove", function (event) {
                        tooltip.style("left", (event.pageX + 10) + "px")
                            .style("top", (event.pageY + 10) + "px");
                    })
                    .on("mouseout", function () {
                        g.selectAll("rect").style("opacity", 1);
                        tooltip.style("display", "none");
                    });
            });

        g.selectAll(".label-x")
            .data(labels)
            .join("text")
            .attr("x", (d, i) => i * size + size / 2)
            .attr("y", -5)
            .attr("text-anchor", "middle")
            .attr("transform", (d, i) => `rotate(-45, ${i * size + size / 2}, -5)`)
            .text(d => d);

        g.selectAll(".label-y")
            .data(labels)
            .join("text")
            .attr("x", -5)
            .attr("y", (d, i) => i * size + size / 2)
            .attr("text-anchor", "end")
            .attr("alignment-baseline", "middle")
            .text(d => d);

        const defs = g.append("defs");

        const gradient = defs.append("linearGradient")
            .attr("id", "legend-gradient")
            .attr("x1", "0%")
            .attr("x2", "100%")
            .attr("y1", "0%")
            .attr("y2", "0%");

        const legendColors = d3.range(-1, 1.1, 0.1);

        legendColors.forEach((d, i) => {
            gradient.append("stop")
                .attr("offset", `${(i / (legendColors.length - 1)) * 100}%`)
                .attr("stop-color", color(d));
        });

        const legendWidth = 200;
        const legendHeight = 10;

        svg.append("rect")
            .attr("x", (svgWidth - legendWidth) / 2)
            .attr("y", canvasSize - 20)
            .attr("width", legendWidth)
            .attr("height", legendHeight)
            .style("fill", "url(#legend-gradient)")
            .style("stroke", "black")
            .style("stroke-width", "0.5");

        svg.append("text")
            .attr("x", (svgWidth - legendWidth) / 2)
            .attr("y", canvasSize - 25)
            .attr("text-anchor", "start")
            .style("font-size", "12px")
            .text("-1");

        svg.append("text")
            .attr("x", (svgWidth + legendWidth) / 2)
            .attr("y", canvasSize - 25)
            .attr("text-anchor", "end")
            .style("font-size", "12px")
            .text("1");
    }

    d3.csv("data/playoff_performance.csv").then(data => {
        function renderHeatmap() {
            const starData = data.filter(d => d.GP < 65);
            const numericCols = ["GP", "MP", "PTS", "TRB", "AST", "STL", "BLK"];

            const matrix = numericCols.map(col1 => {
                return numericCols.map(col2 => {
                    const vals1 = starData.map(d => +d[col1]);
                    const vals2 = starData.map(d => +d[col2]);
                    const corr = pearsonCorrelation(vals1, vals2);
                    return {
                        x: col1,
                        y: col2,
                        value: corr
                    };
                });
            }).flat();

            drawHeatmap(matrix, numericCols);
        }

        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting && !hasAnimated) {
                    hasAnimated = true;
                    renderHeatmap();
                }
            });
        }, {
            threshold: 0.5
        });

        observer.observe(document.querySelector("#heatmap-lm"));
    });
});