// Banking.js
// Importing the necessary files
import React from "react";
import { makeStyles } from "@material-ui/core/styles";
import Typography from "@material-ui/core/Typography";
import TextField from "@material-ui/core/TextField";
import Button from "@material-ui/core/Button";
import Stepper from "@material-ui/core/Stepper";
import Step from "@material-ui/core/Step";
import StepLabel from "@material-ui/core/StepLabel";
import Finish from "./Finish";
import Paper from "@material-ui/core/Paper";
import axios from "axios";
import CR from "./CR";

// Declaring the useStyles react hook.
const useStyles = makeStyles((theme) => ({
  layout: {
    width: "auto",
    marginLeft: theme.spacing(2),
    marginRight: theme.spacing(2),
    [theme.breakpoints.up(600 + theme.spacing(2) * 2)]: {
      width: 600,
      marginLeft: "auto",
      marginRight: "auto",
    },
  },
  width: {
    width: "100%",
  },
  paper: {
    marginTop: theme.spacing(2),
    marginBottom: theme.spacing(3),
    padding: theme.spacing(2),
    [theme.breakpoints.up(600 + theme.spacing(3) * 2)]: {
      marginTop: theme.spacing(2),
      marginBottom: theme.spacing(6),
      padding: theme.spacing(3),
    },
  },
  stepper: {
    padding: theme.spacing(3, 0, 5),
  },
  buttons: {
    display: "flex",
    justifyContent: "flex-end",
  },
  button: {
    marginTop: theme.spacing(3),
    marginLeft: theme.spacing(1),
  },
}));

// Banking function that takes props as arguments
function Banking(props) {
  const classes = useStyles();
  const [balance, setBalance] = React.useState("500");
  const [registered, setRegistered] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState("");
  const steps = ["Login Information", "Shipping Information", "Demo Wallet"];

  async function register() {
    if (pending) return;
    setPending(true);
    try {
      await axios.post("http://localhost:8080/customer", {
        ...props, demo_balance: Number(balance),
      });
      setRegistered(true);
    } catch {
      setError("Could not register. Check your fictional email, passphrase and demo balance.");
    } finally {
      setPending(false);
    }
  }

  if (registered) return <Finish />;

  return (
    <React.Fragment>
      <main className={classes.layout}>
        <Paper className={classes.paper}>
          <Typography component="h1" variant="h4" align="center">
            Customer Registration
          </Typography>
          <Stepper activeStep={2} className={classes.stepper}>
            {steps.map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
          <Typography variant="h6" gutterBottom>
            Demo wallet
          </Typography>
          <Typography>Choose a fictional starting balance. No payment details are needed.</Typography>
          <TextField
            id="demo_balance"
            label="Demo balance (£)"
            type="number"
            inputProps={{ min: 0, max: 1000000 }}
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            fullWidth
          />
          {error && <Typography role="alert" color="error">{error}</Typography>}
          <div className={classes.buttons}>
            <Button variant="contained" color="primary" disabled={pending}
              onClick={register} className={classes.button}>
              Submit
            </Button>
          </div>
        </Paper>
      </main>
      <div>
        <CR />
      </div>
    </React.Fragment>
  );
}

// exporting the Banking function
export default Banking;
