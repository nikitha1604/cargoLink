import argparse
import csv
import os
import sys
from pathlib import Path

# Add backend directory to path if run standalone
sys.path.append(str(Path(__file__).resolve().parent.parent.parent))

from app.simulator.generator import generate_synthetic_data
from app.simulator.runner import run_benchmark_sweep


def main():
    parser = argparse.ArgumentParser(
        description="CargoLink Matching & Optimization Simulator for CSE Research Evaluation"
    )
    parser.add_argument("--containers", type=int, default=25, help="Number of partially filled containers")
    parser.add_argument("--shipments", type=int, default=120, help="Number of trader shipment requests")
    parser.add_argument(
        "--distribution",
        type=str,
        default="uniform",
        choices=["uniform", "normal", "skewed_small"],
        help="Shipment size distribution",
    )
    parser.add_argument("--initial-fill", type=float, default=30.0, help="Average initial container fill %%")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for reproducibility")
    parser.add_argument("--output", type=str, default="benchmark_results.csv", help="CSV export file path")

    args = parser.parse_args()

    print("\n" + "=" * 70)
    print(" CARGOLINK RESEARCH SIMULATOR: PARAMETRIC EXPERIMENT RUNNER")
    print("=" * 70)
    print(f"Containers: {args.containers} | Shipments: {args.shipments} | Distribution: {args.distribution}")
    print(f"Initial Fill: {args.initial_fill}% | Seed: {args.seed}")
    print("-" * 70)

    containers, shipments = generate_synthetic_data(
        num_containers=args.containers,
        num_shipments=args.shipments,
        size_distribution=args.distribution,
        initial_fill_pct=args.initial_fill,
        seed=args.seed,
    )

    results = run_benchmark_sweep(containers, shipments)

    # Print ASCII Table
    header = f"{'Algorithm':<25} | {'Util %':<8} | {'Unmatched %':<12} | {'Savings %':<10} | {'Time (ms)':<10}"
    print(header)
    print("-" * len(header))

    for r in results:
        print(
            f"{r['algorithm']:<25} | {r['utilization_pct']:<8.2f} | {r['unmatched_pct']:<12.2f} | "
            f"{r['cost_saving_pct']:<10.2f} | {r['execution_time_ms']:<10.3f}"
        )

    print("=" * 70)

    # Export to CSV
    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    file_exists = output_path.exists()

    with open(output_path, mode="a" if file_exists else "w", newline="", encoding="utf-8") as f:
        fieldnames = [
            "seed",
            "containers_count",
            "shipments_count",
            "distribution",
            "initial_fill_pct",
            "algorithm",
            "utilization_pct",
            "unmatched_pct",
            "total_cost",
            "cost_saving_pct",
            "execution_time_ms",
            "total_assignments",
        ]
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        if not file_exists:
            writer.writeheader()

        for r in results:
            row = {
                "seed": args.seed,
                "containers_count": args.containers,
                "shipments_count": args.shipments,
                "distribution": args.distribution,
                "initial_fill_pct": args.initial_fill,
                **r,
            }
            writer.writerow(row)

    print(f"Results successfully logged to: {output_path.resolve()}\n")


if __name__ == "__main__":
    main()
