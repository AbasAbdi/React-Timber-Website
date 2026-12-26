import useRecords from "./useRecords";
import React from "react";
import "./App.css";
import { Report } from "./Report";
import { Header } from "./Header";
import { ExportReactCSV } from "./ExportReactCSV";

function Sales() {
  const cor = useRecords("sale");

  var report = () => {
    let custs = [];
    cor.data &&
      cor.data.map((info) => {
        const cost = "£" + info.t_cost;
        const price = "£" + info.t_price;
        const profit = "£" + info.profit;
        return custs.push({
          Sale_ID: info.sale_id,
          Product_Name: info.prod_name,
          Customer_Name: info.cust_name,
          Total_Quantity_Sold: info.t_quantity,
          Total_Cost: cost,
          Total_price: price,
          Profit: profit,
        });
      });
    return custs;
  };

  var state = {
    report: report(),
    fileName: "Sales",
  };

  return (
    <div className="App">
      <Header />
      <div className="row">
        <div className="col-md-8">
          <h2>Sales</h2>
        </div>
        <div className="col-md-4 center">
          <ExportReactCSV csvData={state.report} fileName={state.fileName} />
        </div>
      </div>
      <Report report={report()} />
    </div>
  );
}

export default Sales;
